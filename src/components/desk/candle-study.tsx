import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { formatPct } from "@/components/desk/format";
import { useI18n } from "@/lib/i18n/locale";
import { msg } from "@/lib/i18n/lex";
import { PATTERNS, patternInfo, studyCandles, type CandleStudy, type PatternBias, type PatternId, type SketchBar, type StudyCandle } from "@/lib/crypto/candles";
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

export function CandleStudyPanel() {
  const { tr, locale } = useI18n();
  const [symbol, setSymbol] = useState("BTC");
  const [draft, setDraft] = useState("BTC");
  const [interval, setIntervalId] = useState<IntervalId>("1d");
  const [study, setStudy] = useState<CandleStudy | null>(null);
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState<PatternId | null>(null);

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
          if (first) setFocus(next.hits[0]?.id ?? null);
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

  const recent = (study?.hits ?? []).filter((hit) => hit.ago <= 8).slice(0, 4);

  return (
    <section id="candles" className="scroll-mt-6 rounded-xl bg-surface p-4 shadow-[var(--shadow-border)] md:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <p className="num text-xs tracking-widest text-subtle">CANDLE STUDY</p>
          <h2 className="mt-1 text-lg text-fg">{tr("کندل‌شناسی", "Candlestick study")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {tr(
              "شکل کندل بستهٔ بایننس با قاعدهٔ ثابت خوانده می‌شود: بدنه، سایه، و جای الگو بعد از صعود یا نزول. این بخش دستور خرید و فروش نمی‌دهد.",
              "Closed Binance candles are read with fixed rules: body, wick, and whether the pattern comes after a rise or a drop. This section does not give a buy or sell order.",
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

          <CandleChart study={study} focus={focus} locale={locale} />

          {candles ? <CandlePathStage key={`${study.symbol}-${study.interval}-${focus ?? "none"}`} candles={candles} study={study} focus={focus} /> : null}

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
                const on = focus === hit.id;
                return (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => setFocus(hit.id)}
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
                "در هشت کندل بستهٔ اخیر، الگوی نام‌دار این دفتر دیده نشد.",
                "No named pattern from this book showed up in the last eight closed candles.",
              )}
            </p>
          )}
        </div>
      ) : null}

      <div className="mt-5">
        <h3 className="text-sm text-fg">{tr("دفتر الگو", "Pattern book")}</h3>
        <p className="mt-1 text-sm text-muted">
          {tr(
            "بیست شکل کلاسیک. اگر در سی کندل بستهٔ اخیر همین نماد آمده باشد، روی کارت نوشته شده است.",
            "Twenty classic shapes. If one appeared in the last thirty closed candles of this symbol, the card says so.",
          )}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {PATTERNS.map((info) => {
            const hit = study?.hits.find((row) => row.id === info.id);
            const on = focus === info.id;
            return (
              <button
                key={info.id}
                type="button"
                onClick={() => setFocus(info.id)}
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
                      ? tr("روی آخرین کندل بسته", "On the last closed candle")
                      : tr(`${hit.ago} کندل قبل در این پنجره`, `${hit.ago} candles ago in this window`)
                    : tr("در این پنجره نیست", "Not in this window")}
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

function CandleChart({ study, focus, locale }: { study: CandleStudy; focus: PatternId | null; locale: "fa" | "en" }) {
  const { tr } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const labelId = useId();
  const bars = study.chart;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const apply = () => setWidth(Math.max(280, Math.floor(el.clientWidth)));
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const marked = useMemo(() => {
    const set = new Set<number>();
    const chosen = focus ? study.hits.filter((hit) => hit.id === focus) : study.hits.filter((hit) => hit.ago <= 8);
    for (const hit of chosen) for (const index of hit.marks) set.add(index);
    return set;
  }, [focus, study.hits]);

  const padL = 8;
  const padR = width < 420 ? 52 : 64;
  const padT = 12;
  const priceH = 220;
  const height = padT + priceH + 8;
  const plotW = Math.max(40, width - padL - padR);
  const n = bars.length || 1;
  const x = (i: number) => padL + ((i + 0.5) * plotW) / n;
  let min = Infinity;
  let max = -Infinity;
  for (const bar of bars) {
    min = Math.min(min, bar.low);
    max = Math.max(max, bar.high);
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    min = (bars[bars.length - 1]?.close ?? 1) * 0.98;
    max = (bars[bars.length - 1]?.close ?? 1) * 1.02;
  }
  const pad = (max - min) * 0.08;
  min -= pad;
  max += pad;
  const y = (price: number) => padT + ((max - price) / (max - min)) * priceH;
  const candleW = Math.max(1.5, (plotW / n) * 0.62);
  const hovered = hover != null ? bars[hover] : null;
  const dateLabel = hovered
    ? new Date(hovered.t).toLocaleString(locale === "en" ? "en-GB" : "fa-IR", {
        month: "short",
        day: "numeric",
        hour: study.interval === "4h" ? "2-digit" : undefined,
        minute: study.interval === "4h" ? "2-digit" : undefined,
        timeZone: "Asia/Tehran",
      })
    : "";

  function onMove(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const local = event.clientX - rect.left;
    const i = Math.round(((local - padL) / plotW) * n - 0.5);
    if (i < 0 || i >= bars.length) setHover(null);
    else setHover(i);
  }

  return (
    <div ref={host} className="min-w-0" dir="ltr">
      <p id={labelId} className="num mb-2 min-h-5 text-xs text-subtle">
        {hovered ? (
          <>
            {dateLabel} · O {formatPx(hovered.open)} · H {formatPx(hovered.high)} · L {formatPx(hovered.low)} · C {formatPx(hovered.close)}
          </>
        ) : (
          tr("روی نمودار بکش تا همان کندل خوانده شود", "Drag across the chart to read that candle")
        )}
      </p>
      <svg
        width={width}
        height={height}
        role="img"
        aria-labelledby={labelId}
        className="max-w-full touch-pan-y"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {bars.map((bar, index) => (
          <CandleMark
            key={bar.t}
            bar={bar}
            x={x(index)}
            y={y}
            width={candleW}
            hot={hover === index}
            marked={marked.has(index)}
          />
        ))}
        {hover != null ? <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + priceH} stroke="var(--color-border-strong)" /> : null}
        <text x={padL + plotW + 8} y={y(max)} fill="var(--color-subtle)" fontSize="11" fontFamily="IBM Plex Mono">
          {formatPx(max)}
        </text>
        <text x={padL + plotW + 8} y={y(min)} fill="var(--color-subtle)" fontSize="11" fontFamily="IBM Plex Mono">
          {formatPx(min)}
        </text>
      </svg>
    </div>
  );
}

function CandleMark({
  bar,
  x,
  y,
  width,
  hot,
  marked,
}: {
  bar: StudyCandle;
  x: number;
  y: (price: number) => number;
  width: number;
  hot: boolean;
  marked: boolean;
}) {
  const up = bar.close >= bar.open;
  const color = up ? "var(--color-up)" : "var(--color-down)";
  const top = y(Math.max(bar.open, bar.close));
  const bot = y(Math.min(bar.open, bar.close));
  return (
    <g opacity={marked || hot ? 1 : 0.72}>
      {marked ? <rect x={x - width} y={padTop(y, bar) - 3} width={width * 2} height={markHeight(y, bar)} fill="var(--color-elevated)" rx="2" /> : null}
      <line x1={x} x2={x} y1={y(bar.high)} y2={y(bar.low)} stroke={color} strokeWidth={hot ? 2 : 1.25} />
      <rect x={x - width / 2} y={top} width={width} height={Math.max(1.5, bot - top)} fill={color} />
    </g>
  );
}

function padTop(y: (price: number) => number, bar: StudyCandle): number {
  return y(bar.high);
}

function markHeight(y: (price: number) => number, bar: StudyCandle): number {
  return Math.max(8, y(bar.low) - y(bar.high) + 6);
}
