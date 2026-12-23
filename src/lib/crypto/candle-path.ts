import { matches, patternInfo, type PatternBias, type PatternId } from "./candles.ts";
import type { Candle } from "./ta.ts";

/** How many closed candles the path looks ahead. */
export const PATH_HORIZON = 6;

export type PathStep = {
  /** Returns versus the pattern's closing price. */
  open: number;
  high: number;
  low: number;
  close: number;
  q1: number;
  q3: number;
};

export type PathModel = {
  id: PatternId;
  bias: PatternBias;
  source: "history" | "textbook";
  samples: number;
  horizon: number;
  steps: PathStep[];
  /** Share of other samples whose 3rd close follows the bias. Null if neutral or textbook. */
  hitRate: number | null;
  medianAt3: number;
  anchorEnd: number;
  anchor: number;
  high: number;
  low: number;
  /** Pattern ends that already have a full horizon after them, oldest first. */
  classEnds: number[];
};

export function closedCandles(candles: Candle[], now = Date.now()): Candle[] {
  const last = candles[candles.length - 1];
  if (!last) return [];
  if (last.closeTime > now) return candles.slice(0, -1);
  return candles.slice();
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function quantile(values: number[], q: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo]!;
  const w = pos - lo;
  return sorted[lo]! * (1 - w) + sorted[hi]! * w;
}

function patternEnds(candles: Candle[], id: PatternId): number[] {
  const span = patternInfo(id).bars;
  const ends: number[] = [];
  let last = -span * 2;
  for (let i = span - 1; i < candles.length; i++) {
    if (i - last < span) continue;
    if (!matches(id, candles, i)) continue;
    ends.push(i);
    last = i;
  }
  return ends;
}

function atr(candles: Candle[], end: number): number {
  let sum = 0;
  let count = 0;
  for (let i = Math.max(1, end - 13); i <= end; i++) {
    const bar = candles[i]!;
    const prev = candles[i - 1]!.close;
    sum += Math.max(bar.high - bar.low, Math.abs(bar.high - prev), Math.abs(bar.low - prev));
    count += 1;
  }
  if (!count) return Math.max(candles[end]!.high - candles[end]!.low, candles[end]!.close * 0.01);
  return sum / count;
}

function textbookSteps(bias: PatternBias, unit: number): PathStep[] {
  const dir = bias === "bear" ? -1 : bias === "bull" ? 1 : 0;
  const steps: PathStep[] = [];
  for (let h = 1; h <= PATH_HORIZON; h++) {
    const drift = dir === 0 ? Math.sin(h * 0.9) * unit * 0.35 : dir * unit * 0.32 * h;
    const open = drift - dir * unit * 0.12;
    const close = drift;
    const high = (Math.max(open, close) + unit * 0.28) / 1;
    const low = Math.min(open, close) - unit * 0.28;
    steps.push({
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      q1: close - unit * 0.55,
      q3: close + unit * 0.55,
    });
  }
  return steps;
}

function rangeOf(candles: Candle[], id: PatternId, end: number): { high: number; low: number } {
  const span = patternInfo(id).bars;
  let high = -Infinity;
  let low = Infinity;
  for (let k = 0; k < span; k++) {
    const bar = candles[end - k];
    if (!bar) continue;
    high = Math.max(high, bar.high);
    low = Math.min(low, bar.low);
  }
  return { high, low };
}

/**
 * Typical path after a pattern. The anchor case is left out of the sample,
 * so the line is not trained on the candle you are looking at.
 */
export function projectPattern(input: {
  candles: Candle[];
  id: PatternId;
  anchorEnd?: number;
  now?: number;
}): PathModel | null {
  const closed = closedCandles(input.candles, input.now);
  if (closed.length < 12) return null;
  const info = patternInfo(input.id);
  const ends = patternEnds(closed, input.id);
  const anchorEnd = input.anchorEnd ?? ends[ends.length - 1] ?? closed.length - 1;
  const anchorBar = closed[anchorEnd];
  if (!anchorBar || !(anchorBar.close > 0)) return null;

  const classEnds = ends.filter((end) => end + PATH_HORIZON < closed.length);
  const usable = classEnds.filter((end) => end !== anchorEnd);
  const span = rangeOf(closed, input.id, anchorEnd);
  const base = {
    id: input.id,
    bias: info.bias,
    horizon: PATH_HORIZON,
    anchorEnd,
    anchor: anchorBar.close,
    high: Number.isFinite(span.high) ? span.high : anchorBar.high,
    low: Number.isFinite(span.low) ? span.low : anchorBar.low,
    classEnds,
  };

  if (usable.length < 4) {
    const unit = atr(closed, anchorEnd) / anchorBar.close;
    const steps = textbookSteps(info.bias, unit);
    return {
      ...base,
      source: "textbook",
      samples: usable.length,
      steps,
      hitRate: null,
      medianAt3: steps[2]!.close,
    };
  }

  const buckets = Array.from({ length: PATH_HORIZON }, () => ({
    o: [] as number[],
    h: [] as number[],
    l: [] as number[],
    c: [] as number[],
  }));
  let followed = 0;
  for (const end of usable) {
    const price = closed[end]!.close;
    if (!(price > 0)) continue;
    for (let h = 1; h <= PATH_HORIZON; h++) {
      const bar = closed[end + h]!;
      const slot = buckets[h - 1]!;
      slot.o.push(bar.open / price - 1);
      slot.h.push(bar.high / price - 1);
      slot.l.push(bar.low / price - 1);
      slot.c.push(bar.close / price - 1);
    }
    const later = closed[end + 3]!;
    if (info.bias === "bull" && later.close > price) followed += 1;
    if (info.bias === "bear" && later.close < price) followed += 1;
  }

  const steps: PathStep[] = buckets.map((slot) => {
    const open = median(slot.o);
    const close = median(slot.c);
    const high = Math.max(median(slot.h), open, close);
    const low = Math.min(median(slot.l), open, close);
    return { open, high, low, close, q1: quantile(slot.c, 0.25), q3: quantile(slot.c, 0.75) };
  });

  return {
    ...base,
    source: "history",
    samples: usable.length,
    steps,
    hitRate: info.bias === "neutral" ? null : followed / usable.length,
    medianAt3: steps[2]!.close,
  };
}
