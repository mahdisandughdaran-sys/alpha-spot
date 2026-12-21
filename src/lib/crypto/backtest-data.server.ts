import { readCache, writeCache } from "./cache.server.ts";
import { BACKTEST_UNIVERSE, simulateSpotBacktest, type BtBar, type BacktestReport, type BtSeries } from "./backtest.ts";
import { loadDominanceSeries } from "./dominance.server.ts";
import { simulateOpportunityBacktest, type OpportunityBacktestReport } from "./opportunity-backtest.ts";
import { replayRotation, ROTATION_HISTORY_FROM_MS, type RotationReplay, type RotationSeries } from "./rotation.ts";
import { msg } from "@/lib/i18n/lex";

const BINANCE = "https://data-api.binance.vision/api/v3";
const FRESH_SEC = 12 * 60 * 60;
const STALE_SEC = 14 * 24 * 60 * 60;
/** Keep 2022. Bars before this open used to leak in from the last 1,000-candle page. */
const HISTORY_FROM = ROTATION_HISTORY_FROM_MS;

type RawKline = [number, string, string, string, string, string, number, string];

function clipHistory(bars: BtBar[]): BtBar[] {
  return bars.filter((bar) => bar.t >= HISTORY_FROM);
}

function barsFrom(raw: unknown): BtBar[] {
  if (!Array.isArray(raw)) return [];
  const out: BtBar[] = [];
  for (const row of raw) {
    if (!Array.isArray(row)) continue;
    const t = Number(row[0]);
    const o = Number(row[1]);
    const h = Number(row[2]);
    const l = Number(row[3]);
    const c = Number(row[4]);
    const q = Number(row[7]);
    if (!Number.isFinite(t) || !Number.isFinite(c) || c <= 0) continue;
    out.push({
      t,
      o: Number.isFinite(o) ? o : c,
      h: Number.isFinite(h) ? h : c,
      l: Number.isFinite(l) ? l : c,
      c,
      q: Number.isFinite(q) ? q : 0,
    });
  }
  out.sort((a, b) => a.t - b.t);
  return out;
}

async function fetchWindow(symbol: string, endTime?: number): Promise<unknown[] | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const end = endTime ? `&endTime=${endTime}` : "";
    const res = await fetch(
      `${BINANCE}/klines?symbol=${symbol}USDT&interval=1d&limit=1000${end}`,
      {
        signal: ctrl.signal,
        headers: { Accept: "application/json", "User-Agent": "AlphaSpot/1.3" },
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as unknown;
    return Array.isArray(json) ? json : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadSymbol(symbol: string): Promise<BtBar[] | null> {
  const key = `k4y:${symbol}USDT`;
  const cached = await readCache(key, FRESH_SEC);
  if (cached) {
    const parsed = barsFrom(JSON.parse(cached) as unknown);
    if (parsed.length > 400 && (parsed[0]?.t ?? Infinity) <= HISTORY_FROM) return clipHistory(parsed);
  }
  const dedup = new Map<number, unknown>();
  let endTime: number | undefined;
  for (let window = 0; window < 4; window++) {
    const batch = await fetchWindow(symbol, endTime);
    if (!batch || batch.length < 30) break;
    for (const row of batch) {
      if (Array.isArray(row)) dedup.set(Number(row[0]), row);
    }
    const first = batch[0] as RawKline | undefined;
    const firstT = first ? Number(first[0]) : NaN;
    if (!Number.isFinite(firstT) || firstT <= HISTORY_FROM) break;
    endTime = firstT - 1;
  }
  if (dedup.size < 30) {
    const stale = await readCache(key, STALE_SEC);
    if (!stale) return null;
    const parsed = barsFrom(JSON.parse(stale) as unknown);
    return parsed.length > 200 ? clipHistory(parsed) : null;
  }
  const raw = [...dedup.values()].sort(
    (a, b) => Number((a as RawKline)[0]) - Number((b as RawKline)[0]),
  );
  await writeCache(key, JSON.stringify(raw));
  const bars = clipHistory(barsFrom(raw));
  return bars.length > 200 ? bars : null;
}

export async function runHistoricalBacktest(): Promise<BacktestReport> {
  const series: { symbol: string; name: string; rank: number; bars: BtBar[] }[] = [];
  const queue = [...BACKTEST_UNIVERSE];
  let cursor = 0;
  async function worker() {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      if (!item) continue;
      const bars = await loadSymbol(item.symbol);
      if (bars) series.push({ ...item, bars });
    }
  }
  await Promise.all(Array.from({ length: 4 }, () => worker()));
  if (!series.some((s) => s.symbol === "BTC")) {
    return simulateSpotBacktest([]);
  }
  const dominance = await loadDominanceSeries();
  const report = simulateSpotBacktest(series, dominance);
  // The report keeps satelliteEarned as a statistic. The live book does not read it.
  return report;
}

export async function runOpportunityHistory(): Promise<OpportunityBacktestReport> {
  const series: BtSeries[] = [];
  const queue = [...BACKTEST_UNIVERSE];
  let cursor = 0;
  async function worker() {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      if (!item) continue;
      const bars = await loadSymbol(item.symbol);
      if (bars) series.push({ ...item, bars });
    }
  }
  await Promise.all(Array.from({ length: 4 }, () => worker()));
  return simulateOpportunityBacktest(series);
}

function thinCurve<T>(rows: T[], max = 220): T[] {
  if (rows.length <= max) return rows;
  const step = (rows.length - 1) / (max - 1);
  const out: T[] = [];
  for (let i = 0; i < max; i++) out.push(rows[Math.round(i * step)]!);
  return out;
}

/** Same daily history as the desk backtest. The book is the three-way rotation, not the satellite score. */
export async function runRotationHistory(): Promise<RotationReplay> {
  const series: RotationSeries[] = [];
  const queue = [...BACKTEST_UNIVERSE];
  let cursor = 0;
  async function worker() {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      if (!item) continue;
      const bars = await loadSymbol(item.symbol);
      if (bars) series.push({ symbol: item.symbol, name: item.name, bars });
    }
  }
  await Promise.all(Array.from({ length: 4 }, () => worker()));
  if (!series.some((row) => row.symbol === "BTC")) {
    throw new Error(
      msg(
        "کندل روزانه بیت‌کوین از بایننس نرسید.",
        "Daily Bitcoin candles did not arrive from Binance.",
      ),
    );
  }
  const replay = replayRotation(series);
  if (!replay) {
    throw new Error(
      msg(
        "تاریخچه برای چرخش سه‌حالته کافی نبود.",
        "History was not long enough for the three-way rotation.",
      ),
    );
  }
  return { ...replay, curve: thinCurve(replay.curve) };
}
