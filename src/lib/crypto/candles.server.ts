import { msg } from "@/lib/i18n/lex";
import { studyCandles, type CandleStudy } from "./candles.ts";
import { fetchCandles } from "./ta.server.ts";
import type { IntervalId } from "./ta.ts";

const TTL = 45_000;
const memory = new Map<string, { at: number; row: CandleStudy }>();

export async function loadCandleStudy(symbol: string, interval: IntervalId): Promise<CandleStudy> {
  const key = `${symbol}:${interval}`;
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.row;
  const candles = await fetchCandles(symbol, interval);
  if (!candles) {
    throw new Error(msg("کندل این نماد از بایننس نیامد.", "Binance did not return candles for this symbol."));
  }
  const study = studyCandles({ symbol, interval, candles });
  if (!study) {
    throw new Error(msg("کندل برای کندل‌شناسی کافی نیست.", "There are not enough candles for this study."));
  }
  memory.set(key, { at: Date.now(), row: study });
  return study;
}
