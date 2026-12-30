import { useEffect, useId, useMemo, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { formatPct } from "@/components/desk/format";
import { useI18n } from "@/lib/i18n/locale";
import { msg } from "@/lib/i18n/lex";
import { PATTERNS, patternInfo, studyCandles, type CandleStudy, type PatternBias, type PatternId, type SketchBar, type StudyHit } from "@/lib/crypto/candles";
import { loadPublicCandles } from "@/lib/crypto/public-candles";
import { formatPx, normalizeSymbol, type Candle, type IntervalId } from "@/lib/crypto/ta";
import { CandlePathStage } from "@/components/desk/candle-path";

const QUICK = ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "AVAX", "LINK", "TON"] as const;

const INTERVALS: { id: IntervalId; fa: string; en: string }[] = [
  { id: "4h", fa: "چهارساعته", en: "4 hours" },
  { id: "1d", fa: "روزانه", en: "Daily" },
  { id: "1w", fa: "هفتگی", en: "Weekly" },
];

function biasLabel(bias: PatternBias, tr: (fa: string, en?: string) => string): string {
  if (bias === "bull") return tr("تمایل بالا", "Up bias");
  if (bias === "bear") return tr("تمایل پایین", "Down bias");
  return tr("خنثی", "Neutral");
}

function biasClass(bias: PatternBias): string {
  if (bias === "bull") return "text-up bg-up-dim";
  if (bias === "bear") return "text-down bg-down-dim";
  return "text-muted bg-elevated";
}

type PatternPick = { id: PatternId; t: number };

function candleWhen(t: number, locale: "fa" | "en", interval: IntervalId): string {
  return new Date(t).toLocaleString(locale === "en" ? "en-GB" : "fa-IR", {
    month: "short",
    day: "numeric",
    hour: interval === "4h" ? "2-digit" : undefined,
    minute: interval === "4h" ? "2-digit" : undefined,
    timeZone: "Asia/Tehran",
  });
}

export function CandleStudyPanel() {
  const { tr, locale } = useI18n();
  const [symbol, setSymbol] = useState("BTC");
  const [draft, setDraft] = useState("BTC");
  const [interval, setIntervalId] = useState<IntervalId>("1d");
  const [study, setStudy] = useState<CandleStudy | null>(null);
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<PatternPick | null>(null);
  const [frame, setFrame] = useState<"pattern" | "live">("pattern");

  useEffect(() => {
    let stop = false;
    let first = true;
    const run = () => {
      if (first) {
        setPhase("loading");
        setError(null);
      }
      void loadPublicCandles(symbol, interval)
        .then((rows) => {
          if (stop) return;
          const next = studyCandles({ symbol, interval, candles: rows });
          if (!next) throw new Error(msg("کندل برای کندل‌شناسی کافی نیست.", "There are not enough candles for this study."));
          setCandles(rows);
          setStudy(next);
          setPhase("ready");
          if (first) {
            const top = next.hits[0];
            setPick(top ? { id: top.id, t: top.t } : null);
            setFrame("pattern");
          }
          first = false;
        })
        .catch((err: unknown) => {
          if (stop || !first) return;
          setPhase("error");
          setError(err instanceof Error ? err.message : msg("خواندن کندل انجام نشد.", "The candles could not be read."));
        });
    };
    run();
    const timer = window.setInterval(run, 25_000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [symbol, interval]);

  const recent = useMemo(() => {
    const seen = new Set<PatternId>();
    const out: StudyHit[] = [];
    for (const hit of study?.hits ?? []) {
      if (hit.ago > 24 || seen.has(hit.id)) continue;
      seen.add(hit.id);
      out.push(hit);
      if (out.length === 6) break;
    }
    return out;
  }, [study]);

  function show(id: PatternId, t?: number, scroll = true) {
    const rows = (study?.hits ?? []).filter((row) => row.id === id);
    const hit = t != null && t > 0 ? rows.find((row) => row.t === t) : rows[0];
    setPick(hit ? { id: hit.id, t: hit.t } : { id, t: 0 });
    setFrame("pattern");
    if (scroll) document.getElementById("candle-live")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section id="candles" className="scroll-mt-6 rounded-xl bg-surface p-4 shadow-[var(--shadow-border)] md:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <p className="num text-xs tracking-widest text-subtle">CANDLE STUDY</p>
          <h2 className="mt-1 text-lg text-fg">{tr("کندل‌شناسی", "Candlestick study")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {tr(
              "شکل کندل بستهٔ بایننس با قاعدهٔ ثابت خوانده می‌شود: بدنه، سایه، و جای الگو بعد از صعود یا نزول. روی هر شکلی که شناخته شده بزن تا همان کندل‌ها روی نمودار قیمت زنده قاب شود. این بخش دستور خرید و فروش نمی‌دهد.",
              "Closed Binance candles are read with fixed rules: body, wick, and whether the pattern comes after a rise or a drop. Tap any shape that was found and those candles are framed on the live price chart. This section does not give a buy or sell order.",
            )}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <div className="flex gap-1 overflow-x-auto">
          {QUICK.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSymbol(item)}
              className={
                symbol === item
                  ? "num h-11 shrink-0 rounded-md bg-elevated px-3 text-sm text-fg"
                  : "num h-11 shrink-0 rounded-md px-3 text-sm text-muted"
              }
            >
              {item}
            </button>
          ))}
        </div>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            const next = normalizeSymbol(draft);
            if (!next) {
              setPhase("error");
              setError(msg("نماد نامعتبر است.", "That symbol is not valid."));
              return;
            }
            setSymbol(next);
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value.toUpperCase())}
            aria-label={tr("نماد", "Symbol")}
            className="num h-11 min-w-0 flex-1 rounded-md bg-bg px-3 text-sm text-fg outline-none"
            placeholder="BTC"
            suppressHydrationWarning
          />
          <button type="submit" className="h-11 rounded-md bg-accent px-4 text-sm text-accent-fg">
            {tr("خواندن کندل", "Read candles")}
          </button>
          <div className="flex gap-1">
            {INTERVALS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIntervalId(item.id)}
                className={
                  interval === item.id
                    ? "h-11 rounded-md bg-elevated px-3 text-sm text-fg"
                    : "h-11 rounded-md px-3 text-sm text-muted"
                }
              >
                {tr(item.fa, item.en)}
              </button>
            ))}
          </div>
        </form>
      </div>

      {phase === "loading" ? (
        <div className="mt-4 flex h-56 items-center justify-center rounded-lg bg-bg">
          <p className="flex items-center gap-2 text-sm text-muted">
            <LoaderCircle className="size-4 animate-spin" />
            {tr("کندل‌ها از بایننس می‌آیند", "Loading candles from Binance")}
          </p>
        </div>
      ) : null}

      {phase === "error" ? (
        <p className="mt-4 text-sm text-down">{error ? tr(error) : tr("خواندن کندل انجام نشد.", "The candles could not be read.")}</p>
      ) : null}

      {phase === "ready" && study ? (
        <div className="mt-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-sm text-muted">
              <span className="num text-fg">{study.symbol}</span>
              {" · "}
              {tr(INTERVALS.find((item) => item.id === study.interval)?.fa ?? "", INTERVALS.find((item) => item.id === study.interval)?.en ?? "")}
              {study.live ? tr(" · کندل آخر هنوز باز است و در الگو نمی‌آید", " · the last candle is still open and is not used") : ""}
            </p>
            <p className="num text-xl text-fg">
              {formatPx(study.lastPrice)}{" "}
              <span className={study.change >= 0 ? "text-sm text-up" : "text-sm text-down"}>{formatPct(study.change)}</span>
            </p>
          </div>

          <LivePriceChart
            candles={candles ?? []}
            study={study}
            pick={pick}
            frame={frame}
            locale={locale}
            onPick={(id, t) => show(id, t, false)}
            onFrame={setFrame}
          />

          {candles ? (
            <CandlePathStage
              key={`${study.symbol}-${study.interval}-${pick?.id ?? "none"}-${pick?.t ?? 0}`}
              candles={candles}
              study={study}
              focus={pick?.id ?? null}
              anchorT={pick?.t ?? null}
            />
          ) : null}

          <div className="grid gap-2 sm:grid-cols-3">
            <Stat label={tr("بدنه", "Body")} value={`${study.lastClosed.bodyPct}%`} />
            <Stat label={tr("سایه بالا", "Upper wick")} value={`${study.lastClosed.upperPct}%`} />
            <Stat label={tr("سایه پایین", "Lower wick")} value={`${study.lastClosed.lowerPct}%`} />
          </div>
          <p className="text-sm leading-relaxed text-muted">
            {study.lastClosed.bull
              ? tr("آخرین کندل بسته صعودی است.", "The last closed candle is bullish.")
              : tr("آخرین کندل بسته نزولی است.", "The last closed candle is bearish.")}{" "}
            {study.lastClosed.names.length
              ? tr("شکل همان کندل: ", "Shape of that candle: ") +
                study.lastClosed.names.map((id) => tr(patternInfo(id).nameFa, patternInfo(id).nameEn)).join(locale === "en" ? ", " : "، ")
              : tr("آن کندل به اسم یک الگوی تک‌کندلی ثبت نشده است.", "That candle is not filed as a one-candle pattern.")}
          </p>

          {recent.length ? (
            <div className="grid gap-2">
              {recent.map((hit) => {
                const info = patternInfo(hit.id);
                const on = pick?.id === hit.id && pick.t === hit.t;
                return (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => show(hit.id, hit.t)}
                    className={
                      on
                        ? "rounded-lg bg-elevated px-4 py-3 text-start shadow-[var(--shadow-border)]"
                        : "rounded-lg px-4 py-3 text-start hover:bg-elevated"
                    }
                  >
                    <p className="flex flex-wrap items-center gap-2 text-sm text-fg">
                      <span>{tr(info.nameFa, info.nameEn)}</span>
                      <span className={`rounded-md px-2 py-0.5 text-xs ${biasClass(info.bias)}`}>{biasLabel(info.bias, tr)}</span>
                      <span className="num text-xs text-subtle">
                        {hit.ago === 0
                          ? tr("آخرین کندل بسته", "Last closed candle")
                          : tr(`${hit.ago} کندل قبل`, `${hit.ago} candles ago`)}
                      </span>
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{tr(info.lessonFa, info.lessonEn)}</p>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted">
              {tr(
                "در بیست‌وچهار کندل بستهٔ اخیر، الگوی نام‌دار این دفتر دیده نشد. از دفتر پایین یکی را بزن؛ اگر در تاریخ بارگذاری‌شده باشد روی نمودار می‌آید.",
                "No named pattern from this book showed up in the last twenty-four closed candles. Pick one from the book below; if it is in the loaded history it will land on the chart.",
              )}
            </p>
          )}
        </div>
      ) : null}

      <div className="mt-5">
        <h3 className="text-sm text-fg">{tr("دفتر الگو", "Pattern book")}</h3>
        <p className="mt-1 text-sm text-muted">
          {tr(
            "بیست‌وشش شکل. هر کارت را بزن تا آخرین بارِ همان شکل روی نمودار قیمت زنده قاب شود. اگر چند بار آمده، تاریخ‌ها بالای نمودار است.",
            "Twenty-six shapes. Tap a card to frame the latest time that shape printed on the live price chart. If it printed more than once, the dates sit above the chart.",
          )}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {PATTERNS.map((info) => {
            const group = study?.hits.filter((row) => row.id === info.id) ?? [];
            const hit = group[0];
            const on = pick?.id === info.id;
            return (
              <button
                key={info.id}
                type="button"
                onClick={() => show(info.id, hit?.t)}
                className={
                  on
                    ? "rounded-lg bg-elevated p-3 text-start shadow-[var(--shadow-border)]"
                    : "rounded-lg bg-bg p-3 text-start hover:bg-elevated"
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-fg">{tr(info.nameFa, info.nameEn)}</p>
                    <p className={`mt-1 inline-block rounded-md px-2 py-0.5 text-xs ${biasClass(info.bias)}`}>
                      {biasLabel(info.bias, tr)}
                    </p>
                  </div>
                  <Sketch bars={info.sketch} />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">{tr(info.lessonFa, info.lessonEn)}</p>
                <p className="num mt-2 text-xs text-subtle">
                  {hit
                    ? hit.ago === 0
                      ? tr(
                          `روی آخرین کندل بسته · ${group.length} بار در این داده`,
                          `On the last closed candle · ${group.length} in this data`,
                        )
                      : tr(
                          `آخرین، ${hit.ago} کندل قبل · ${group.length} بار در این داده`,
                          `Latest was ${hit.ago} candles ago · ${group.length} in this data`,
                        )
                    : tr("در کندل‌های بارگذاری‌شده نیست", "Not in the loaded candles")}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-bg px-3 py-3">
      <p className="text-xs text-subtle">{label}</p>
      <p className="num mt-1 text-sm text-fg">{value}</p>
    </div>
  );
}

function Sketch({ bars }: { bars: SketchBar[] }) {
  const w = 96;
  const h = 64;
  const slot = w / bars.length;
  const cw = Math.min(16, slot * 0.42);
  const y = (value: number) => 4 + (1 - value) * (h - 8);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-16 w-24 shrink-0" aria-hidden="true">
      {bars.map((bar, index) => {
        const x = slot * index + slot / 2;
        const up = bar.c >= bar.o;
        const color = up ? "var(--color-up)" : "var(--color-down)";
        const top = y(Math.max(bar.o, bar.c));
        const bot = y(Math.min(bar.o, bar.c));
        return (
          <g key={index}>
            <line x1={x} x2={x} y1={y(bar.h)} y2={y(bar.l)} stroke={color} strokeWidth="1.5" />
            <rect x={x - cw / 2} y={top} width={cw} height={Math.max(2, bot - top)} fill={color} rx="1" />
          </g>
        );
      })}
    </svg>
  );
}

const VIEW = 46;

function LivePriceChart({
  candles,
  study,
  pick,
  frame,
  locale,
  onPick,
  onFrame,
}: {
  candles: Candle[];
  study: CandleStudy;
  pick: PatternPick | null;
  frame: "pattern" | "live";
  locale: "fa" | "en";
  onPick: (id: PatternId, t: number) => void;
  onFrame: (next: "pattern" | "live") => void;
}) {
  const { tr } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const labelId = useId();

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const apply = () => setWidth(Math.max(280, Math.floor(el.clientWidth)));
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const byTime = useMemo(() => {
    const map = new Map<number, number>();
    candles.forEach((bar, index) => map.set(bar.t, index));
    return map;
  }, [candles]);

  const hit = pick && pick.t > 0 ? (study.hits.find((row) => row.id === pick.id && row.t === pick.t) ?? null) : null;
  const info = pick ? patternInfo(pick.id) : null;
  const occurrences = pick ? study.hits.filter((row) => row.id === pick.id) : [];
  const endIndex = hit ? (byTime.get(hit.t) ?? candles.length - 1) : candles.length - 1;
  const start = useMemo(() => {
    if (!candles.length) return 0;
    if (frame === "live" || !hit) return Math.max(0, candles.length - VIEW);
    const after = Math.min(12, Math.max(4, Math.round(VIEW * 0.22)));
    let next = endIndex + after - (VIEW - 1);
    if (next < 0) next = 0;
    if (next + VIEW > candles.length) next = Math.max(0, candles.length - VIEW);
    return next;
  }, [candles.length, endIndex, frame, hit]);
  const view = candles.slice(start, start + VIEW);
  const marked = useMemo(() => {
    const set = new Set<number>();
    if (!hit) return set;
    const end = byTime.get(hit.t);
    if (end == null) return set;
    for (let k = 0; k < hit.span; k++) {
      const local = end - k - start;
      if (local >= 0 && local < view.length) set.add(local);
    }
    return set;
  }, [byTime, hit, start, view.length]);

  const padL = 8;
  const padR = width < 420 ? 58 : 72;
  const padT = 28;
  const priceH = 248;
  const height = padT + priceH + 8;
  const plotW = Math.max(40, width - padL - padR);
  const n = Math.max(view.length, 1);
  const x = (i: number) => padL + ((i + 0.5) * plotW) / n;
  let min = Infinity;
  let max = -Infinity;
  for (const bar of view) {
    min = Math.min(min, bar.low);
    max = Math.max(max, bar.high);
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    min = (view[view.length - 1]?.close ?? 1) * 0.98;
    max = (view[view.length - 1]?.close ?? 1) * 1.02;
  }
  const pad = (max - min) * 0.08;
  min -= pad;
  max += pad;
  const y = (price: number) => padT + ((max - price) / (max - min)) * priceH;
  const candleW = Math.max(2.2, (plotW / n) * 0.62);
  const hovered = hover != null ? view[hover] : null;
  const liveIndex = candles.length - 1;
  const inView = marked.size > 0;
  const locals = [...marked].sort((a, b) => a - b);
  const frameBox = locals.length
    ? {
        x: x(locals[0]!) - candleW * 0.9,
        w: x(locals[locals.length - 1]!) - x(locals[0]!) + candleW * 1.8,
        y: y(Math.max(...locals.map((i) => view[i]!.high))) - 8,
        h: y(Math.min(...locals.map((i) => view[i]!.low))) - y(Math.max(...locals.map((i) => view[i]!.high))) + 16,
      }
    : null;

  function indexAt(clientX: number, svg: SVGSVGElement): number | null {
    const rect = svg.getBoundingClientRect();
    const local = ((clientX - rect.left) / rect.width) * width;
    const i = Math.round(((local - padL) / plotW) * n - 0.5);
    if (i < 0 || i >= view.length) return null;
    return i;
  }

  function ownersAt(localIndex: number): StudyHit[] {
    const global = start + localIndex;
    return study.hits
      .filter((row) => {
        const end = byTime.get(row.t);
        if (end == null) return false;
        return global <= end && global >= end - row.span + 1;
      })
      .sort((a, b) => a.ago - b.ago || a.span - b.span);
  }

  return (
    <div id="candle-live" className="scroll-mt-24 rounded-lg bg-bg px-3 py-3 md:px-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="num inline-flex items-center gap-2 text-xs tracking-widest text-subtle">
            <span className="live-dot" aria-hidden />
            LIVE
          </p>
          <h3 className="mt-1 text-base text-fg">{tr("نمودار قیمت زنده", "Live price chart")}</h3>
        </div>
        <button type="button" onClick={() => onFrame(frame === "live" ? "pattern" : "live")} className="h-11 rounded-md bg-elevated px-3 text-sm text-fg">
          {frame === "live" ? tr("برگرد به الگو", "Back to the pattern") : tr("برو به قیمت الان", "Jump to the live price")}
        </button>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {!info
          ? tr("یک شکل را از فهرست یا دفتر انتخاب کن تا روی همین نمودار قیمت قاب شود.", "Pick a shape from the list or the book to frame it on this price chart.")
          : !hit
            ? tr(
                `${info.nameFa} در کندل‌های بارگذاری‌شدهٔ این نماد نیست. نمودار روی قیمت زنده مانده.`,
                `${info.nameEn} is not in the loaded candles for this symbol. The chart stays on the live price.`,
              )
            : frame === "live" && !inView
              ? tr(
                  `${info.nameFa} ${hit.ago} کندل قبل از قیمت الان است و داخل این قاب نیست.`,
                  `${info.nameEn} is ${hit.ago} candles before the live price and is outside this frame.`,
                )
              : tr(
                  `قاب زرد همان ${info.nameFa} است، روی قیمت واقعی ${study.symbol}. کندل بازِ آخر داخل الگو حساب نمی‌شود.`,
                  `The amber frame is that ${info.nameEn}, on the real ${study.symbol} price. The still-open candle is not part of a pattern.`,
                )}
      </p>
      {occurrences.length > 1 ? (
        <div className="mt-3 flex gap-1 overflow-x-auto pb-1">
          {occurrences.map((row, index) => {
            const on = hit?.t === row.t;
            return (
              <button
                key={row.t}
                type="button"
                onClick={() => onPick(row.id, row.t)}
                className={
                  on
                    ? "num h-11 shrink-0 rounded-md bg-elevated px-3 text-xs text-fg"
                    : "num h-11 shrink-0 rounded-md px-3 text-xs text-muted"
                }
              >
                {tr(`مورد ${index + 1}`, `Case ${index + 1}`)}
                {" · "}
                {candleWhen(row.t, locale, study.interval)}
              </button>
            );
          })}
        </div>
      ) : null}
      <div ref={host} className="mt-3 min-w-0" dir="ltr">
        <p id={labelId} className="num mb-2 min-h-5 text-xs text-subtle">
          {hovered ? (
            <>
              {candleWhen(hovered.t, locale, study.interval)} · O {formatPx(hovered.open)} · H {formatPx(hovered.high)} · L {formatPx(hovered.low)} · C{" "}
              {formatPx(hovered.close)}
            </>
          ) : (
            tr("روی نمودار بکش. اگر آن کندل داخل الگویی باشد، با زدن انتخاب می‌شود.", "Drag across the chart. If that candle sits inside a pattern, a tap selects it.")
          )}
        </p>
        <svg
          width={width}
          height={height}
          role="img"
          aria-labelledby={labelId}
          className="max-w-full cursor-pointer touch-pan-y"
          onPointerMove={(event) => setHover(indexAt(event.clientX, event.currentTarget))}
          onPointerLeave={() => setHover(null)}
          onClick={(event) => {
            const local = indexAt(event.clientX, event.currentTarget);
            if (local == null) return;
            const owners = ownersAt(local);
            if (!owners.length) return;
            const current = owners.findIndex((row) => pick && row.id === pick.id && row.t === pick.t);
            const next = owners[(current + 1) % owners.length] ?? owners[0]!;
            onPick(next.id, next.t);
          }}
        >
          {frameBox && info ? (
            <g className="pattern-frame">
              <rect x={frameBox.x} y={Math.max(16, frameBox.y)} width={Math.max(frameBox.w, candleW * 1.6)} height={Math.max(18, frameBox.h)} rx="4" />
              <text
                x={Math.min(padL + plotW - 8, Math.max(padL + 4, frameBox.x))}
                y={Math.max(14, frameBox.y - 4)}
                fill="var(--color-warn)"
                fontSize="12"
                fontFamily="Vazirmatn, sans-serif"
              >
                {tr(info.nameFa, info.nameEn)}
              </text>
            </g>
          ) : null}
          {view.map((bar, index) => {
            const up = bar.close >= bar.open;
            const color = up ? "var(--color-up)" : "var(--color-down)";
            const top = y(Math.max(bar.open, bar.close));
            const bot = y(Math.min(bar.open, bar.close));
            const cx = x(index);
            const hot = hover === index;
            const on = marked.has(index);
            const openBar = study.live && start + index === liveIndex;
            return (
              <g key={bar.t} opacity={on || hot ? 1 : 0.45}>
                <line x1={cx} x2={cx} y1={y(bar.high)} y2={y(bar.low)} stroke={color} strokeWidth={on || hot ? 2 : 1.25} />
                <rect
                  x={cx - candleW / 2}
                  y={top}
                  width={candleW}
                  height={Math.max(1.5, bot - top)}
                  fill={openBar ? "transparent" : color}
                  stroke={openBar ? color : "none"}
                  strokeWidth={openBar ? 1.4 : 0}
                />
              </g>
            );
          })}
          {hover != null ? <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + priceH} stroke="var(--color-border-strong)" /> : null}
          <text x={padL + plotW + 8} y={y(max)} fill="var(--color-subtle)" fontSize="11" fontFamily="IBM Plex Mono">
            {formatPx(max)}
          </text>
          <text x={padL + plotW + 8} y={y(min)} fill="var(--color-subtle)" fontSize="11" fontFamily="IBM Plex Mono">
            {formatPx(min)}
          </text>
        </svg>
      </div>
    </div>
  );
}
