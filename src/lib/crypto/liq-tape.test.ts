import assert from "node:assert/strict";
import { test } from "node:test";
import type { FlowCandle, LiqMap } from "./confluence.ts";
import { buildFeedTape, poolLevels, projectEstimatedTape, type LiqPrint } from "./liq-tape.ts";

function candles(n: number): FlowCandle[] {
  const out: FlowCandle[] = [];
  for (let i = 0; i < n; i++) {
    const close = 100 + Math.sin(i / 3) * 2;
    out.push({
      t: 1_700_000_000_000 + i * 3_600_000,
      open: close - 0.2,
      high: close + 0.8,
      low: close - 0.8,
      close,
      volume: 10,
      takerBuy: 6,
    });
  }
  return out;
}

function map(): LiqMap {
  return {
    bins: [
      { price: 96, longHeat: 0.9, shortHeat: 0.05 },
      { price: 104, longHeat: 0.05, shortHeat: 0.85 },
    ],
    clusters: [
      { side: "long", price: 96, low: 95, high: 97, heat: 0.9, distance: -0.04 },
      { side: "short", price: 104, low: 103, high: 105, heat: 0.8, distance: 0.04 },
    ],
  };
}

test("scaffold tape names the two pool levels and stays inside its price window", () => {
  const tape = projectEstimatedTape({
    symbol: "BTC",
    price: 100,
    candles: candles(30),
    map: map(),
    generatedAt: "2026-12-28T23:58:00.000Z",
  });
  assert.equal(tape.source, "scaffold");
  assert.equal(tape.candles.length, 24);
  assert.ok(tape.cells.length > 0);
  for (const cell of tape.cells) {
    assert.ok(cell.intensity >= 0.05 && cell.intensity <= 1);
    assert.ok(cell.price > tape.priceMin && cell.price < tape.priceMax);
  }
  const pools = poolLevels(tape).map((level) => level.price);
  assert.deepEqual(pools, [104, 96]);
  assert.ok(tape.levels.some((level) => level.kind === "spot" && level.price === 100));
});

test("an empty map still returns a spot level the chart can draw", () => {
  const tape = projectEstimatedTape({
    symbol: "ETH",
    price: 50,
    candles: candles(4),
    map: { bins: [], clusters: [] },
    generatedAt: "2026-12-28T00:00:00.000Z",
  });
  assert.equal(tape.cells.length, 0);
  assert.deepEqual(poolLevels(tape), []);
  assert.equal(tape.levels[0]?.kind, "spot");
});

test("feed tape bins prints by hour and price and prefers unswept pools", () => {
  const bars = candles(3);
  const t0 = bars[0]!.t;
  const prints: LiqPrint[] = [
    { t: t0 + 10, price: 110, notionalUsd: 1000, side: "short" },
    { t: t0 + 2 * 3_600_000 + 10, price: 108, notionalUsd: 400, side: "short" },
    { t: t0 + 10, price: 92, notionalUsd: 5000, side: "long" },
    { t: t0 + 10, price: 90, notionalUsd: 800, side: "long" },
  ];
  bars[1] = { ...bars[1]!, high: 111, low: 99, close: 105 };
  bars[2] = { ...bars[2]!, high: 106, low: 91, close: 104 };
  const tape = buildFeedTape({
    symbol: "BTC",
    price: 104,
    candles: bars,
    prints,
    generatedAt: "2026-12-30T00:00:00.000Z",
  });
  assert.ok(tape);
  assert.equal(tape.source, "feed");
  assert.equal(tape.cells.length, 4);
  for (const cell of tape.cells) {
    assert.ok(cell.intensity > 0 && cell.intensity <= 1);
    assert.ok(cell.t === bars[0]!.t || cell.t === bars[2]!.t);
  }
  const brightest = tape.cells.find((cell) => cell.intensity === 1);
  assert.equal(brightest?.side, "long");
  const pools = poolLevels(tape).map((level) => level.price);
  assert.equal(pools.length, 2);
  assert.ok(Math.abs(pools[0]! - 108) < 0.6);
  assert.ok(Math.abs(pools[1]! - 90) < 0.6);
  assert.ok(tape.levels.some((level) => level.kind === "spot" && level.price === 104));
});

test("an empty print list is not a feed", () => {
  assert.equal(
    buildFeedTape({
      symbol: "ETH",
      price: 50,
      candles: candles(4),
      prints: [],
      generatedAt: "2026-12-30T00:00:00.000Z",
    }),
    null,
  );
});
