import assert from "node:assert/strict";
import { test } from "node:test";
import { matches, studyCandles, type PatternId } from "./candles.ts";
import type { Candle } from "./ta.ts";

function bar(i: number, open: number, close: number, high: number, low: number): Candle {
  return {
    t: i * 86_400_000,
    closeTime: (i + 1) * 86_400_000 - 1,
    open,
    close,
    high,
    low,
    volume: 1,
  };
}

function decline(count = 6): Candle[] {
  const out: Candle[] = [];
  let price = 100;
  for (let i = 0; i < count; i++) {
    const open = price;
    price -= 2;
    out.push(bar(i, open, price, open + 0.3, price - 0.3));
  }
  return out;
}

function rally(): Candle[] {
  const out: Candle[] = [];
  let price = 80;
  for (let i = 0; i < 6; i++) {
    const open = price;
    price += 2;
    out.push(bar(i, open, price, price + 0.3, open - 0.3));
  }
  return out;
}

test("hammer after a decline, not a hanging man", () => {
  const candles = decline();
  candles.push(bar(6, 89, 90.2, 90.5, 84));
  const i = candles.length - 1;
  assert.equal(matches("hammer", candles, i), true);
  assert.equal(matches("hanging-man", candles, i), false);
  assert.equal(matches("doji", candles, i), false);
});

test("shooting star after a rally", () => {
  const candles = rally();
  candles.push(bar(6, 93, 92.2, 98, 92.05));
  const i = candles.length - 1;
  assert.equal(matches("shooting-star", candles, i), true);
  assert.equal(matches("inverted-hammer", candles, i), false);
});

test("bullish engulfing covers the prior body", () => {
  const candles = decline();
  const prev = candles[candles.length - 1]!;
  candles.push(bar(6, prev.close - 0.4, prev.open + 0.6, prev.open + 1, prev.close - 0.8));
  assert.equal(matches("bull-engulf", candles, candles.length - 1), true);
});

test("morning star closes through the first midpoint", () => {
  const candles = decline();
  candles.push(bar(6, 88, 87.85, 88.35, 87.15));
  candles.push(bar(7, 87.8, 91.5, 92, 87.4));
  assert.equal(matches("morning-star", candles, candles.length - 1), true);
});

test("three white soldiers need real bodies after a drop", () => {
  const candles = decline();
  candles.push(bar(6, 87, 90, 90.4, 86.7));
  candles.push(bar(7, 89.2, 92.4, 92.8, 88.9));
  candles.push(bar(8, 91.6, 95, 95.4, 91.3));
  assert.equal(matches("three-white", candles, candles.length - 1), true);
});

test("study reports the hammer on the last closed candle and ignores a still-open bar", () => {
  const candles = decline(12);
  candles.push(bar(12, 77, 78.2, 78.5, 72));
  const open = bar(13, 78.2, 79, 79.2, 78);
  open.closeTime = candles[12]!.closeTime + 86_400_000;
  candles.push(open);
  const now = candles[12]!.closeTime + 1_000;
  const study = studyCandles({ symbol: "BTC", interval: "1d", candles, now });
  assert.ok(study);
  assert.equal(study!.live, true);
  assert.equal(study!.lastClosed.names.includes("hammer" as PatternId), true);
  const hit = study!.hits.find((row) => row.id === "hammer");
  assert.ok(hit);
  assert.equal(hit!.ago, 0);
  assert.equal(hit!.t, candles[12]!.t);
});

test("tweezer bottom matches equal lows after a decline", () => {
  const candles = decline();
  const prev = candles[candles.length - 1]!;
  candles.push(bar(6, prev.close + 0.15, prev.close + 3.4, prev.close + 3.6, prev.low + 0.01));
  assert.equal(matches("tweezer-bottom", candles, candles.length - 1), true);
  assert.equal(matches("tweezer-top", candles, candles.length - 1), false);
});

test("three inside up confirms the harami through the mother body", () => {
  const candles = decline();
  const mother = candles[candles.length - 1]!;
  candles.push(bar(6, mother.close + 0.25, mother.close + 1.05, mother.close + 1.15, mother.close + 0.15));
  candles.push(bar(7, mother.close + 0.9, mother.high + 1.1, mother.high + 1.3, mother.close + 0.7));
  const i = candles.length - 1;
  assert.equal(matches("three-inside-up", candles, i), true);
  assert.equal(matches("three-inside-down", candles, i), false);
});

test("bullish belt hold opens on its low after a drop", () => {
  const candles = decline();
  const prev = candles[candles.length - 1]!;
  candles.push(bar(6, prev.close - 0.15, prev.close + 3.1, prev.close + 3.25, prev.close - 0.22));
  assert.equal(matches("bull-belt", candles, candles.length - 1), true);
  assert.equal(matches("bear-belt", candles, candles.length - 1), false);
});

test("study keeps more than one hammer and stamps each candle", () => {
  const older = decline(8);
  older.push(bar(8, 85, 86.2, 86.5, 80));
  let price = 86.2;
  for (let i = 9; i < 16; i++) {
    const open = price;
    price -= 1.6;
    older.push(bar(i, open, price, open + 0.25, price - 0.25));
  }
  older.push(bar(16, price + 0.8, price + 2, price + 2.3, price - 3.4));
  const study = studyCandles({ symbol: "ETH", interval: "4h", candles: older, now: older[older.length - 1]!.closeTime + 10 });
  assert.ok(study);
  const hammers = study!.hits.filter((row) => row.id === "hammer");
  assert.equal(hammers.length, 2);
  assert.ok(hammers.every((row) => row.t > 0));
  assert.equal(hammers[0]!.ago < hammers[1]!.ago, true);
});
