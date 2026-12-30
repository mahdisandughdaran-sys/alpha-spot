import assert from "node:assert/strict";
import { test } from "node:test";
import type { FlowCandle, LiqMap } from "./confluence.ts";
import { poolLevels, projectEstimatedTape } from "./liq-tape.ts";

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
