import type { FlowCandle, LiqMap } from "./confluence.ts";

/**
 * Price × time liquidation tape.
 *
 * Handoff — the chart only paints this shape. Do not treat `source: "scaffold"`
 * as a liquidation feed.
 *
 * 1. Replace `projectEstimatedTape` (called from `confluence.server.ts`) with a
 *    builder that fills `cells` from real liquidation prints: one bucket per
 *    hour and price, `intensity` in 0..1, `side` long or short.
 * 2. Keep this type. `LiqTapeChart` must stay a pure painter.
 * 3. Set `source` to `"feed"` once `cells` come from that feed. The chart
 *    already warns while the source is still `"scaffold"`.
 * 4. `levels` with `kind: "pool"` are the title prices and the side chips.
 *    Choose them from the brightest unswept pools, not from a fixed list.
 *    `kind: "spot"` is the last price.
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
