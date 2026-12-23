import assert from "node:assert/strict";
import { test } from "node:test";
import { projectPattern } from "./candle-path.ts";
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

function episode(start: number, follow: number): Candle[] {
  const out: Candle[] = [];
  let price = 100;
  for (let i = 0; i < 6; i++) {
    const open = price;
    price -= 2;
    out.push(bar(start + i, open, price, open + 0.2, price - 0.2));
  }
  const hammer = bar(start + 6, price + 1, price + 2.2, price + 2.5, price - 4);
  out.push(hammer);
  let next = hammer.close;
  for (let i = 0; i < 8; i++) {
    const open = next;
    next = open * (1 + follow);
    out.push(bar(start + 7 + i, open, next, Math.max(open, next) * 1.002, Math.min(open, next) * 0.998));
  }
  return out;
}

test("history path leaves the candle you are watching out of the sample", () => {
  const candles = [0, 1, 2, 3, 4, 5].flatMap((n) => episode(n * 20, 0.01));
  const model = projectPattern({ candles, id: "hammer" });
  assert.ok(model);
  assert.equal(model!.source, "history");
  assert.equal(model!.classEnds.length, 6);
  assert.equal(model!.samples, 5);
  assert.ok(model!.medianAt3 > 0);
  assert.equal(model!.hitRate, 1);
  assert.equal(model!.anchorEnd, 81);
});

test("a lone hammer falls back to the textbook path", () => {
  const candles = episode(0, 0.01).slice(0, 7);
  while (candles.length < 20) {
    const prev = candles[candles.length - 1]!;
    candles.push(bar(candles.length, prev.close, prev.close * 0.995, prev.close * 1.001, prev.close * 0.99));
  }
  const model = projectPattern({ candles, id: "hammer", anchorEnd: 6 });
  assert.ok(model);
  assert.equal(model!.source, "textbook");
  assert.equal(model!.samples, 0);
  assert.equal(model!.steps.length, 6);
  assert.ok(model!.steps[5]!.close > 0);
});

test("replay anchor is not inside its own median", () => {
  const up = [0, 1, 2, 3].flatMap((n) => episode(n * 20, 0.02));
  const down = episode(80, -0.03);
  const candles = [...up, ...down];
  const heldOut = projectPattern({ candles, id: "hammer", anchorEnd: 66 });
  assert.ok(heldOut);
  assert.equal(heldOut!.samples, heldOut!.classEnds.length - 1);
  assert.ok(heldOut!.medianAt3 > 0.04);
});
