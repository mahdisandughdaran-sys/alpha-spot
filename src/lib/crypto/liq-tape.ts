import type { FlowCandle, LiqMap } from "./confluence.ts";

/**
 * Price × time liquidation tape.
 *
 * `LiqTapeChart` only paints this shape. `buildFeedTape` fills `cells` from
 * real liquidation prints (hour × price, intensity 0..1, source `"feed"`).
 * `projectEstimatedTape` remains the fallback when that feed returns nothing:
 * it smears the leverage model across 24 candles and stays `source: "scaffold"`.
 * Pool levels are the brightest clusters price has not traded through since
 * they printed. `kind: "spot"` is the last price.
 */
export type LiqTapeSide = "long" | "short";

export type LiqTapeCell = {
  /** Unix ms, start of the hour bucket. */
  t: number;
  /** Mid price of the bin. */
  price: number;
  /** 0..1. Brighter means more estimated liquidation in that hour and price. */
  intensity: number;
  side: LiqTapeSide;
};

export type LiqTapeCandle = {
  t: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export type LiqLevel = {
  price: number;
  /** "pool" is a highlighted liquidation level. "spot" is the last price. */
  kind: "pool" | "spot";
  side?: LiqTapeSide;
};

export type LiqTape = {
  symbol: string;
  windowMs: number;
  priceMin: number;
  priceMax: number;
  cells: LiqTapeCell[];
  candles: LiqTapeCandle[];
  levels: LiqLevel[];
  /** "scaffold" smears the leverage model across time. "feed" is a real print source. */
  source: "scaffold" | "feed";
  generatedAt: string;
};

/** One forced liquidation from a public print feed. */
export type LiqPrint = {
  /** Unix ms. */
  t: number;
  price: number;
  notionalUsd: number;
  /** Side that was liquidated. */
  side: LiqTapeSide;
};

const ROWS = 72;
const HOUR = 3_600_000;

/** Scaffold only. Spreads the existing leverage-model bins across the last 24 candles. */
export function projectEstimatedTape(input: {
  symbol: string;
  price: number;
  candles: FlowCandle[];
  map: LiqMap;
  generatedAt: string;
}): LiqTape {
  const candles = input.candles
    .filter((bar) => bar.t > 0 && bar.high > 0 && bar.low > 0 && bar.close > 0 && bar.high >= bar.low)
    .slice(-24);
  const last = candles.at(-1)?.close ?? 0;
  const price = input.price > 0 ? input.price : last;

  const samples = [
    price,
    ...candles.flatMap((bar) => [bar.low, bar.high]),
    ...input.map.bins.map((bin) => bin.price),
    ...input.map.clusters.map((cluster) => cluster.price),
  ].filter((n) => n > 0);
  let priceMin = samples.length ? Math.min(...samples) : price * 0.94;
  let priceMax = samples.length ? Math.max(...samples) : price * 1.06;
  if (!(priceMax > priceMin)) {
    priceMin = (price || 1) * 0.94;
    priceMax = (price || 1) * 1.06;
  }
  const pad = (priceMax - priceMin) * 0.08;
  priceMin -= pad;
  priceMax += pad;

  const times = candles.length
    ? candles.map((bar) => bar.t)
    : Array.from({ length: 24 }, (_, i) => Date.now() - (23 - i) * HOUR);
  const rows = priceRows(priceMin, priceMax, ROWS);
  const profile = rows.map((rowPrice) => heatAt(rowPrice, input.map));

  const cells: LiqTapeCell[] = [];
  for (const t of times) {
    for (let i = 0; i < rows.length; i++) {
      const slot = profile[i]!;
      if (slot.intensity < 0.05) continue;
      cells.push({ t, price: rows[i]!, intensity: slot.intensity, side: slot.side });
    }
  }

  const first = times[0] ?? 0;
  const end = times.at(-1) ?? first;
  return {
    symbol: input.symbol,
    windowMs: Math.max(HOUR, end - first || 24 * HOUR),
    priceMin,
    priceMax,
    cells,
    candles: candles.map((bar) => ({
      t: bar.t,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
    })),
    levels: levelsFrom(input.map, price),
    source: "scaffold",
    generatedAt: input.generatedAt,
  };
}

export function poolLevels(tape: LiqTape): LiqLevel[] {
  return [...tape.levels.filter((level) => level.kind === "pool")].sort((a, b) => b.price - a.price);
}

/**
 * Hour × price tape from real liquidation prints.
 * Returns null when nothing in the candle window can be binned, so the caller
 * can keep the scaffold instead of painting an empty feed.
 */
export function buildFeedTape(input: {
  symbol: string;
  price: number;
  candles: FlowCandle[];
  prints: LiqPrint[];
  generatedAt: string;
}): LiqTape | null {
  const candles = input.candles
    .filter((bar) => bar.t > 0 && bar.high > 0 && bar.low > 0 && bar.close > 0 && bar.high >= bar.low)
    .slice(-24);
  const last = candles.at(-1)?.close ?? 0;
  const price = input.price > 0 ? input.price : last;
  if (!candles.length || !(price > 0)) return null;

  const open = candles[0]!.t;
  const close = candles.at(-1)!.t + HOUR;
  const wickLo = Math.min(...candles.map((bar) => bar.low));
  const wickHi = Math.max(...candles.map((bar) => bar.high));
  const span = Math.max(wickHi - wickLo, price * 0.008);
  const kept = input.prints.filter(
    (print) =>
      print.t >= open &&
      print.t < close &&
      print.price > 0 &&
      print.notionalUsd > 0 &&
      print.price >= wickLo - span * 0.5 &&
      print.price <= wickHi + span * 0.5,
  );
  if (!kept.length) return null;

  let priceMin = Math.min(wickLo, ...kept.map((print) => print.price));
  let priceMax = Math.max(wickHi, ...kept.map((print) => print.price));
  if (!(priceMax > priceMin)) return null;
  const pad = (priceMax - priceMin) * 0.08;
  priceMin -= pad;
  priceMax += pad;

  const grid = new Map<string, { t: number; i: number; long: number; short: number }>();
  for (const print of kept) {
    const t = candleBucket(print.t, candles);
    if (t == null) continue;
    const i = rowIndex(print.price, priceMin, priceMax, ROWS);
    const key = `${t}:${i}`;
    const cell = grid.get(key) ?? { t, i, long: 0, short: 0 };
    if (print.side === "short") cell.short += print.notionalUsd;
    else cell.long += print.notionalUsd;
    grid.set(key, cell);
  }
  if (!grid.size) return null;

  let max = 0;
  const rows = Array.from({ length: ROWS }, () => ({ long: 0, short: 0, peak: 0, peakHour: open }));
  for (const cell of grid.values()) {
    const notion = cell.long + cell.short;
    max = Math.max(max, notion);
    const row = rows[cell.i]!;
    row.long += cell.long;
    row.short += cell.short;
    if (notion >= row.peak) {
      row.peak = notion;
      row.peakHour = cell.t;
    }
  }
  if (!(max > 0)) return null;

  const cells: LiqTapeCell[] = [];
  for (const cell of grid.values()) {
    const notion = cell.long + cell.short;
    const intensity = Math.sqrt(notion / max);
    if (intensity < 0.08) continue;
    cells.push({
      t: cell.t,
      price: rowMid(cell.i, priceMin, priceMax, ROWS),
      intensity: Math.max(0, Math.min(1, intensity)),
      side: cell.short > cell.long ? "short" : "long",
    });
  }

  return {
    symbol: input.symbol,
    windowMs: Math.max(HOUR, close - open),
    priceMin,
    priceMax,
    cells,
    candles: candles.map((bar) => ({
      t: bar.t,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
    })),
    levels: poolLevelsFrom(rows, priceMin, priceMax, price, candles),
    source: "feed",
    generatedAt: input.generatedAt,
  };
}

function poolLevelsFrom(
  rows: { long: number; short: number; peakHour: number }[],
  priceMin: number,
  priceMax: number,
  spot: number,
  candles: FlowCandle[],
): LiqLevel[] {
  const score = rows.map((row) => row.long + row.short);
  const smooth = score.map((_, i) => {
    const left = score[i - 1] ?? 0;
    const mid = score[i] ?? 0;
    const right = score[i + 1] ?? 0;
    return left * 0.25 + mid * 0.5 + right * 0.25;
  });
  const peaks: number[] = [];
  for (let i = 0; i < smooth.length; i++) {
    const left = i === 0 ? -1 : smooth[i - 1]!;
    const right = i === smooth.length - 1 ? -1 : smooth[i + 1]!;
    if (smooth[i]! > 0 && smooth[i]! >= left && smooth[i]! > right) peaks.push(i);
  }

  type Candidate = { price: number; side: LiqTapeSide; score: number; unswept: boolean };
  const candidates: Candidate[] = [];
  for (const i of peaks) {
    const row = rows[i]!;
    const level = rowMid(i, priceMin, priceMax, ROWS);
    if (!(level > 0) || Math.abs(level - spot) / spot < 0.001) continue;
    const above = level > spot;
    candidates.push({
      price: level,
      side: row.short >= row.long ? "short" : "long",
      score: score[i] ?? 0,
      unswept: !tradedThrough(level, above, row.peakHour, candles),
    });
  }

  const above = brightest(candidates.filter((level) => level.price > spot));
  const below = brightest(candidates.filter((level) => level.price < spot));
  const levels: LiqLevel[] = [];
  if (above) levels.push({ price: above.price, kind: "pool", side: above.side });
  levels.push({ price: spot, kind: "spot" });
  if (below) levels.push({ price: below.price, kind: "pool", side: below.side });
  return levels.sort((a, b) => b.price - a.price);
}

function brightest<T extends { score: number; unswept: boolean }>(list: T[]): T | undefined {
  const fresh = list.filter((level) => level.unswept);
  const use = fresh.length ? fresh : list;
  return [...use].sort((a, b) => b.score - a.score)[0];
}

function tradedThrough(level: number, above: boolean, peakHour: number, candles: FlowCandle[]): boolean {
  for (const bar of candles) {
    if (bar.t <= peakHour) continue;
    if (above ? bar.high >= level : bar.low <= level) return true;
  }
  return false;
}

function candleBucket(t: number, candles: FlowCandle[]): number | null {
  let lo = 0;
  let hi = candles.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid]!.t <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (ans < 0) return null;
  const open = candles[ans]!.t;
  const next = candles[ans + 1]?.t ?? open + HOUR;
  if (t >= next) return null;
  return open;
}

function rowIndex(price: number, min: number, max: number, count: number): number {
  const i = Math.floor(((price - min) / (max - min)) * count);
  return Math.min(count - 1, Math.max(0, i));
}

function rowMid(i: number, min: number, max: number, count: number): number {
  return min + ((max - min) * (i + 0.5)) / count;
}

function priceRows(min: number, max: number, count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(min + ((max - min) * (i + 0.5)) / count);
  return out;
}

function heatAt(price: number, map: LiqMap): { intensity: number; side: LiqTapeSide } {
  if (!map.bins.length || !(price > 0)) return { intensity: 0, side: "long" };
  const band = Math.max(price * 0.004, 1e-8);
  let long = 0;
  let short = 0;
  for (const bin of map.bins) {
    const d = (bin.price - price) / band;
    const w = Math.exp(-0.5 * d * d);
    long += bin.longHeat * w;
    short += bin.shortHeat * w;
  }
  return {
    intensity: Math.max(0, Math.min(1, Math.max(long, short))),
    side: short > long ? "short" : "long",
  };
}

function levelsFrom(map: LiqMap, price: number): LiqLevel[] {
  const long = strongest(map, "long");
  const short = strongest(map, "short");
  const levels: LiqLevel[] = [];
  if (short) levels.push({ price: short.price, kind: "pool", side: "short" });
  if (price > 0) levels.push({ price, kind: "spot" });
  if (long) levels.push({ price: long.price, kind: "pool", side: "long" });
  return levels.sort((a, b) => b.price - a.price);
}

function strongest(map: LiqMap, side: LiqTapeSide) {
  return map.clusters
    .filter((cluster) => cluster.side === side)
    .sort((a, b) => b.heat - a.heat)[0];
}
