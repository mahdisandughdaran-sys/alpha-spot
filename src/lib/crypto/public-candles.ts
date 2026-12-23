import { msg } from "@/lib/i18n/lex";
import type { Candle, IntervalId } from "./ta.ts";

type RawKline = [number, string, string, string, string, string, number];

function candlesFrom(rows: RawKline[]): Candle[] {
  const out: Candle[] = [];
  for (const row of rows) {
    const open = Number(row[1]);
    const high = Number(row[2]);
    const low = Number(row[3]);
    const close = Number(row[4]);
    const volume = Number(row[5]);
    if (!(close > 0) || !(high >= low)) continue;
    out.push({
      t: Number(row[0]),
      open,
      high,
      low,
      close,
      volume: Number.isFinite(volume) ? volume : 0,
      closeTime: Number(row[6]),
    });
  }
  return out;
}

/** Browser fetch. Binance's public data host sends CORS headers; the app server is not required. */
export async function loadPublicCandles(symbol: string, interval: IntervalId): Promise<Candle[]> {
  const hosts = ["https://data-api.binance.vision", "https://api.binance.com"];
  for (const host of hosts) {
    try {
      const url = `${host}/api/v3/klines?symbol=${encodeURIComponent(symbol)}USDT&interval=${interval}&limit=320`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const rows = (await res.json()) as RawKline[];
      if (!Array.isArray(rows)) continue;
      const candles = candlesFrom(rows);
      if (candles.length >= 12) return candles;
    } catch {
      // CORS or network. Try the next host.
    }
  }
  throw new Error(msg("کندل این نماد از بایننس نیامد.", "Binance did not return candles for this symbol."));
}
