import { createServerFn } from "@tanstack/react-start";
import { msg } from "@/lib/i18n/lex";
import type { CandleStudy } from "./candles.ts";
import { normalizeSymbol, type IntervalId } from "./ta.ts";

export const loadCandleStudyFn = createServerFn({ method: "POST" })
  .validator((input: { symbol?: string; interval?: string }) => {
    const symbol = normalizeSymbol(String(input?.symbol ?? ""));
    if (!symbol) throw new Error(msg("نماد نامعتبر است.", "That symbol is not valid."));
    const interval = input?.interval;
    if (interval !== "4h" && interval !== "1d" && interval !== "1w") {
      throw new Error(msg("بازه نامعتبر است.", "That timeframe is not valid."));
    }
    return { symbol, interval: interval as IntervalId };
  })
  .handler(async ({ data }): Promise<CandleStudy> => {
    const { loadCandleStudy } = await import("./candles.server.ts");
    return loadCandleStudy(data.symbol, data.interval);
  });
