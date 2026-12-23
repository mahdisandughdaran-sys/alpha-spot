import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from "react";
import { PATH_HORIZON, closedCandles, projectPattern, type PathModel, type PathStep } from "@/lib/crypto/candle-path";
import type { CandleStudy, PatternId, StudyCandle } from "@/lib/crypto/candles";
import { patternInfo } from "@/lib/crypto/candles";
import type { Candle } from "@/lib/crypto/ta";
import { formatPx } from "@/lib/crypto/ta";
import { useI18n } from "@/lib/i18n/locale";
import { formatPct } from "@/components/desk/format";

type DrawBar = { t?: number; open: number; high: number; low: number; close: number };

type SceneBar = { bar: DrawBar; marked: boolean; live: boolean; outcome: boolean };

function toDraw(bar: StudyCandle | Candle | DrawBar): DrawBar {
  return { t: "t" in bar ? bar.t : undefined, open: bar.open, high: bar.high, low: bar.low, close: bar.close };
}

function fromStep(anchor: number, step: PathStep): DrawBar {
  const open = anchor * (1 + step.open);
  const close = anchor * (1 + step.close);
  const high = Math.max(anchor * (1 + step.high), open, close);
  const low = Math.min(anchor * (1 + step.low), open, close);
  return { open, high, low, close };
}

export function CandlePathStage({
  candles,
  study,
  focus,
  anchorT,
}: {
  candles: Candle[];
  study: CandleStudy;
  focus: PatternId | null;
  anchorT?: number | null;
}) {
  const { tr, locale } = useI18n();
  const id = focus ?? study.hits[0]?.id ?? null;
  const hit = id
    ? (study.hits.find((row) => row.id === id && (anchorT == null || anchorT <= 0 || row.t === anchorT)) ??
      study.hits.find((row) => row.id === id) ??
      null)
    : null;
  const closed = useMemo(() => closedCandles(candles), [candles]);
  const anchorEnd = hit ? closed.length - 1 - hit.ago : undefined;
  const model = useMemo(() => {
    if (!id) return null;
    return projectPattern({ candles, id, anchorEnd });
  }, [anchorEnd, candles, id]);

  const [classOn, setClassOn] = useState(false);
  const [classIndex, setClassIndex] = useState(0);
  const [reveal, setReveal] = useState(false);

  useEffect(() => {
    if (!model?.classEnds.length) return;
    setClassIndex(model.classEnds.length - 1);
    setReveal(false);
  }, [model?.id, model?.classEnds.length]);

  if (!id || !model) {
    return (
      <div className="rounded-lg bg-bg px-4 py-4">
        <p className="text-sm text-muted">
          {tr(
            "برای کشیدن مسیر، یک شکل از فهرست بالا یا دفتر الگو انتخاب کن.",
            "Pick a shape from the list above, or from the pattern book, to draw its path.",
          )}
        </p>
      </div>
    );
  }

  const info = patternInfo(id);
  const onChart = hit != null;
  const classEnd = model.classEnds[Math.min(classIndex, Math.max(0, model.classEnds.length - 1))] ?? null;
  const classModel =
    classOn && classEnd != null ? projectPattern({ candles, id, anchorEnd: classEnd }) : null;
  const shown = classOn && classModel ? classModel : model;

  return (
    <div className="rounded-lg bg-bg px-3 py-4 md:px-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <p className="num inline-flex items-center gap-2 text-xs tracking-widest text-subtle">
            <span className="live-dot" aria-hidden />
            PATH
          </p>
          <h3 className="mt-1 text-base text-fg">
            {tr("مسیر بعد از ", "Path after ")}
            {tr(info.nameFa, info.nameEn)}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {shown.source === "history"
              ? tr(
                  "خط‌چین، میانهٔ کندل‌های بعد از همین شکل در تاریخ این نماد است. خود این مورد داخل آمار نیست. این مسیر سفارش خرید یا فروش نیست.",
                  "The dashed line is the median of what followed this same shape on this symbol. This case is not inside that sample. The path is not a buy or sell order.",
                )
              : tr(
                  "این شکل در دادهٔ بارگذاری‌شده کم تکرار شده. خط‌چین شکل کتابی است و با نوسان ۱۴ کندل اخیر اندازه شده، نه آمار همین نماد.",
                  "This shape is rare in the loaded data. The dashed line is the textbook shape, sized with the last 14 candles of range, not this symbol’s own record.",
                )}
          </p>
        </div>
        <button
          type="button"
          disabled={!model.classEnds.length}
          onClick={() => {
            setClassOn((value) => !value);
            setReveal(false);
          }}
          className="h-11 rounded-md bg-elevated px-3 text-sm text-fg disabled:opacity-40"
        >
          {classOn
            ? tr("بازگشت به نمودار زنده", "Back to the live chart")
            : tr(`کلاس الگو (${model.classEnds.length})`, `Pattern class (${model.classEnds.length})`)}
        </button>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Stat
          label={tr("تکرار کنارگذاشته‌نشده", "Other cases")}
          value={shown.source === "history" ? String(shown.samples) : tr("کم", "Few")}
        />
        <Stat
          label={tr("هم‌جهتی تا کندل سوم", "With the bias by bar 3")}
          value={
            shown.hitRate == null
              ? shown.bias === "neutral"
                ? tr("بدون جهت", "No direction")
                : "—"
              : `${Math.round(shown.hitRate * 100)}%`
          }
        />
        <Stat label={tr("میانه تا کندل سوم", "Median by bar 3")} value={formatPct(shown.medianAt3)} />
      </div>

      {classOn && classEnd != null && classModel ? (
        <ClassDesk
          candles={closed}
          model={classModel}
          index={Math.min(classIndex, model.classEnds.length - 1)}
          total={model.classEnds.length}
          reveal={reveal}
          locale={locale}
          interval={study.interval}
          onIndex={(next) => {
            setClassIndex(next);
            setReveal(false);
          }}
          onReveal={() => setReveal((value) => !value)}
        />
      ) : (
        <LivePath study={study} model={model} hitAgo={hit?.ago ?? null} onChart={onChart} locale={locale} />
      )}

      <p className="mt-3 text-sm leading-relaxed text-muted">
        {classOn
          ? tr(
              "در کلاس، سقف و کف الگو را عمداً نشان نمی‌دهیم تا اول خود مسیر را با کندل‌های قبل مقایسه کنی.",
              "In class the pattern’s high and low stay hidden, so you compare the path with the candles before it first.",
            )
          : levelCopy(shown, onChart, tr)}
      </p>
    </div>
  );
}

function levelCopy(
  model: PathModel,
  placed: boolean,
  tr: (fa: string, en?: string) => string,
): string {
  if (!placed) {
    return tr(
      "این شکل روی کندل‌های اخیر نیست. خط‌چین می‌گوید اگر آخرین قیمت، نقطهٔ شروع همان مسیر تاریخی باشد قیمت معمولاً کجا می‌رود.",
      "This shape is not on the recent candles. The dashed line shows where price usually travels if the last price is the start of that historical path.",
    );
  }
  if (model.bias === "bull") {
    return tr(
      `تأیید کتابی: بستن بالای ${formatPx(model.high)}. ابطال: بستن زیر ${formatPx(model.low)}. تا آن بستن، شکل فقط یک شکل است.`,
      `Book confirmation: a close above ${formatPx(model.high)}. Invalidation: a close under ${formatPx(model.low)}. Until that close, the shape is only a shape.`,
    );
  }
  if (model.bias === "bear") {
    return tr(
      `تأیید کتابی: بستن زیر ${formatPx(model.low)}. ابطال: بستن بالای ${formatPx(model.high)}.`,
      `Book confirmation: a close under ${formatPx(model.low)}. Invalidation: a close above ${formatPx(model.high)}.`,
    );
  }
  return tr(
    `این شکل جهت ندارد. خروج از بالا ${formatPx(model.high)} و خروج از پایین ${formatPx(model.low)} فقط محدوده را می‌شکند.`,
    `This shape has no direction. A break above ${formatPx(model.high)} or under ${formatPx(model.low)} only leaves the range.`,
  );
}

function LivePath({
  study,
  model,
  hitAgo,
  onChart,
  locale,
}: {
  study: CandleStudy;
  model: PathModel;
  hitAgo: number | null;
  onChart: boolean;
  locale: "fa" | "en";
}) {
  const { tr } = useI18n();
  const chart = study.chart;
  const end = onChart && hitAgo != null ? chart.length - (study.live ? 2 : 1) - hitAgo : chart.length - 1;
  const safeEnd = Math.max(0, Math.min(chart.length - 1, end));
  const bars: SceneBar[] = chart.map((bar, index) => ({
    bar: toDraw(bar),
    marked: onChart && hitAgo != null && index <= safeEnd && index > safeEnd - patternInfo(model.id).bars,
    live: study.live && index === chart.length - 1,
    outcome: false,
  }));
  const origin = onChart ? safeEnd : chart.length - 1;
  const priceAnchor = onChart ? model.anchor : (chart[chart.length - (study.live ? 2 : 1)]?.close ?? model.anchor);
  const ghosts = model.steps.map((step, index) => ({
    at: origin + 1 + index,
    bar: fromStep(priceAnchor, step),
  }));
  const band = model.steps.map((step, index) => ({
    at: origin + 1 + index,
    low: priceAnchor * (1 + step.q1),
    high: priceAnchor * (1 + step.q3),
  }));
  const slots = Math.max(bars.length, origin + 1 + PATH_HORIZON);
  const progressed = onChart && hitAgo != null && hitAgo > 0 && hitAgo <= PATH_HORIZON;
  const lastClosed = chart[chart.length - (study.live ? 2 : 1)];
  const actual = lastClosed && model.anchor > 0 ? lastClosed.close / model.anchor - 1 : 0;
  const expected = progressed ? model.steps[hitAgo - 1]!.close : null;

  return (
    <div className="mt-4">
      <PathChart
        bars={bars}
        ghosts={ghosts}
        band={band}
        slots={slots}
        confirm={onChart && model.bias !== "neutral" ? (model.bias === "bear" ? model.low : model.high) : null}
        invalidate={onChart && model.bias !== "neutral" ? (model.bias === "bear" ? model.high : model.low) : null}
        locale={locale}
        interval={study.interval}
      />
      {progressed && expected != null ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {tr(
            `از بسته شدن الگو ${hitAgo} کندل گذشته. قیمت ${formatPct(actual)} آمده و میانهٔ تاریخ تا اینجا ${formatPct(expected)} بوده.`,
            `${hitAgo} candles have closed since the pattern. Price is ${formatPct(actual)} against a historical median of ${formatPct(expected)} by now.`,
          )}
        </p>
      ) : onChart && hitAgo === 0 ? (
        <p className="mt-2 text-sm text-muted">
          {tr(
            "الگو تازه روی آخرین کندل بسته دیده شده. خط‌چین هنوز جلوی قیمت است.",
            "The pattern just printed on the last closed candle. The dashed path is still ahead of price.",
          )}
        </p>
      ) : null}
    </div>
  );
}

function ClassDesk({
  candles,
  model,
  index,
  total,
  reveal,
  locale,
  interval,
  onIndex,
  onReveal,
}: {
  candles: Candle[];
  model: PathModel;
  index: number;
  total: number;
  reveal: boolean;
  locale: "fa" | "en";
  interval: CandleStudy["interval"];
  onIndex: (index: number) => void;
  onReveal: () => void;
}) {
  const { tr } = useI18n();
  const end = model.anchorEnd;
  const from = Math.max(0, end - 28);
  const history = candles.slice(from, end + 1);
  const future = candles.slice(end + 1, end + 1 + PATH_HORIZON);
  const span = patternInfo(model.id).bars;
  const bars: SceneBar[] = history.map((bar, i) => ({
    bar: toDraw(bar),
    marked: i >= history.length - span,
    live: false,
    outcome: false,
  }));
  if (reveal) {
    for (const bar of future) {
      bars.push({ bar: toDraw(bar), marked: false, live: false, outcome: true });
    }
  }
  const ghosts = model.steps.map((step, stepIndex) => ({
    at: history.length + stepIndex,
    bar: fromStep(model.anchor, step),
  }));
  const band = model.steps.map((step, stepIndex) => ({
    at: history.length + stepIndex,
    low: model.anchor * (1 + step.q1),
    high: model.anchor * (1 + step.q3),
  }));
  const slots = history.length + PATH_HORIZON;
  const third = future[2];
  const actual = third ? third.close / model.anchor - 1 : null;
  const withBias =
    actual == null || model.bias === "neutral"
      ? null
      : model.bias === "bull"
        ? actual > 0
        : actual < 0;

  return (
    <div className="mt-4 flex flex-col gap-3">
      <p className="text-sm text-muted">
        {tr(
          "آیندهٔ این مورد پنهان است. مسیر را با بقیهٔ تاریخ مقایسه کن، بعد نتیجه را باز کن.",
          "This case’s future is hidden. Compare the path with the rest of the history, then open the result.",
        )}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-subtle">
          {tr(`مورد ${index + 1} از ${total}`, `Case ${index + 1} of ${total}`)}
          <input
            type="range"
            min={0}
            max={Math.max(0, total - 1)}
            value={index}
            onChange={(event) => onIndex(Number(event.target.value))}
            className="h-11 w-full"
          />
        </label>
        <button type="button" onClick={onReveal} className="h-11 rounded-md bg-accent px-4 text-sm text-accent-fg">
          {reveal ? tr("دوباره پنهان کن", "Hide it again") : tr("نشان بده چه شد", "Reveal what happened")}
        </button>
      </div>
      <PathChart bars={bars} ghosts={ghosts} band={band} slots={slots} confirm={null} invalidate={null} locale={locale} interval={interval} />
      {reveal && actual != null ? (
        <p className={`text-sm leading-relaxed ${withBias ? "text-up" : withBias === false ? "text-down" : "text-muted"}`}>
          {model.bias === "neutral"
            ? tr(
                `تا کندل سوم قیمت ${formatPct(actual)} جابه‌جا شده. میانهٔ بقیه ${formatPct(model.medianAt3)} بوده.`,
                `By bar 3 price had moved ${formatPct(actual)}. The median of the other cases was ${formatPct(model.medianAt3)}.`,
              )
            : withBias
              ? tr(
                  `هم‌جهت شد: واقعیت ${formatPct(actual)}، میانهٔ بقیه ${formatPct(model.medianAt3)}. یک بار هم‌جهت شدن، قاعده نمی‌سازد.`,
                  `It followed the bias: actual ${formatPct(actual)}, median of the others ${formatPct(model.medianAt3)}. One agreement does not make a rule.`,
                )
              : tr(
                  `خلاف تمایل شد: واقعیت ${formatPct(actual)}، میانهٔ بقیه ${formatPct(model.medianAt3)}. برای همین شکل به‌تنهایی دستور نیست.`,
                  `It went against the bias: actual ${formatPct(actual)}, median of the others ${formatPct(model.medianAt3)}. That is why the shape alone is not an order.`,
                )}
        </p>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-surface px-3 py-3">
      <p className="text-xs text-subtle">{label}</p>
      <p className="num mt-1 text-sm text-fg">{value}</p>
    </div>
  );
}

function PathChart({
  bars,
  ghosts,
  band,
  slots,
  confirm,
  invalidate,
  locale,
  interval,
}: {
  bars: SceneBar[];
  ghosts: { at: number; bar: DrawBar }[];
  band: { at: number; low: number; high: number }[];
  slots: number;
  confirm: number | null;
  invalidate: number | null;
  locale: "fa" | "en";
  interval: CandleStudy["interval"];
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

  const padL = 8;
  const padR = width < 420 ? 58 : 72;
  const padT = 16;
  const priceH = 248;
  const height = padT + priceH + 8;
  const n = Math.max(slots, 1);
  const plotW = Math.max(40, width - padL - padR);
  const x = (i: number) => padL + ((i + 0.5) * plotW) / n;

  let min = Infinity;
  let max = -Infinity;
  const take = (low: number, high: number) => {
    min = Math.min(min, low);
    max = Math.max(max, high);
  };
  for (const row of bars) take(row.bar.low, row.bar.high);
  for (const row of ghosts) take(row.bar.low, row.bar.high);
  for (const row of band) take(row.low, row.high);
  if (confirm != null) take(confirm, confirm);
  if (invalidate != null) take(invalidate, invalidate);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    min = 0.98;
    max = 1.02;
  }
  const pad = (max - min) * 0.08;
  min -= pad;
  max += pad;
  const y = (price: number) => padT + ((max - price) / (max - min)) * priceH;
  const candleW = Math.max(1.5, (plotW / n) * 0.62);

  const hoverBar = hover == null ? null : (bars.find((_, index) => index === hover)?.bar ?? ghosts.find((row) => row.at === hover)?.bar ?? null);
  const dateLabel =
    hoverBar?.t != null
      ? new Date(hoverBar.t).toLocaleString(locale === "en" ? "en-GB" : "fa-IR", {
          month: "short",
          day: "numeric",
          hour: interval === "4h" ? "2-digit" : undefined,
          minute: interval === "4h" ? "2-digit" : undefined,
          timeZone: "Asia/Tehran",
        })
      : "";

  const bandPath = (() => {
    if (band.length < 2) return "";
    const forward = band.map((row) => `${x(row.at)},${y(row.high)}`).join(" ");
    const back = [...band].reverse().map((row) => `${x(row.at)},${y(row.low)}`).join(" ");
    return `${forward} ${back}`;
  })();
  const line = ghosts.map((row) => `${x(row.at)},${y(row.bar.close)}`).join(" ");

  function onMove(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const local = event.clientX - rect.left;
    const i = Math.round(((local - padL) / plotW) * n - 0.5);
    if (i < 0 || i >= n) setHover(null);
    else setHover(i);
  }

  return (
    <div ref={host} className="min-w-0" dir="ltr">
      <p id={labelId} className="num mb-2 min-h-5 text-xs text-subtle">
        {hoverBar ? (
          <>
            {dateLabel ? `${dateLabel} · ` : tr("مسیر میانه", "Median path") + " · "}O {formatPx(hoverBar.open)} · H {formatPx(hoverBar.high)} · L{" "}
            {formatPx(hoverBar.low)} · C {formatPx(hoverBar.close)}
          </>
        ) : (
          tr("کندل توپر واقعی است. خط‌چین و باند، میانه و نیمهٔ وسط گذشته‌اند.", "Solid candles are real. The dash and band are the median and the middle half of the past.")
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
        {bandPath ? <polygon points={bandPath} fill="var(--color-warn-dim)" /> : null}
        {confirm != null ? (
          <line x1={padL} x2={padL + plotW} y1={y(confirm)} y2={y(confirm)} stroke="var(--color-up)" strokeDasharray="4 4" strokeWidth="1" />
        ) : null}
        {invalidate != null ? (
          <line
            x1={padL}
            x2={padL + plotW}
            y1={y(invalidate)}
            y2={y(invalidate)}
            stroke="var(--color-down)"
            strokeDasharray="4 4"
            strokeWidth="1"
          />
        ) : null}
        {ghosts.map((row) => (
          <Ghost key={row.at} bar={row.bar} x={x(row.at)} y={y} width={candleW} />
        ))}
        {line ? <polyline points={line} fill="none" stroke="var(--color-warn)" strokeWidth="1.5" className="path-flow" /> : null}
        {bars.map((row, index) => (
          <Real key={row.bar.t ?? index} bar={row} x={x(index)} y={y} width={candleW} hot={hover === index} />
        ))}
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

function Real({
  bar,
  x,
  y,
  width,
  hot,
}: {
  bar: SceneBar;
  x: number;
  y: (price: number) => number;
  width: number;
  hot: boolean;
}) {
  const up = bar.bar.close >= bar.bar.open;
  const color = up ? "var(--color-up)" : "var(--color-down)";
  const top = y(Math.max(bar.bar.open, bar.bar.close));
  const bot = y(Math.min(bar.bar.open, bar.bar.close));
  return (
    <g opacity={bar.marked || hot || bar.outcome ? 1 : 0.88}>
      {bar.marked ? (
        <rect x={x - width} y={y(bar.bar.high) - 3} width={width * 2} height={Math.max(8, y(bar.bar.low) - y(bar.bar.high) + 6)} fill="var(--color-elevated)" rx="2" />
      ) : null}
      <line x1={x} x2={x} y1={y(bar.bar.high)} y2={y(bar.bar.low)} stroke={color} strokeWidth={hot || bar.outcome ? 2 : 1.25} />
      <rect
        x={x - width / 2}
        y={top}
        width={width}
        height={Math.max(1.5, bot - top)}
        fill={bar.live ? "transparent" : color}
        stroke={bar.live ? color : "none"}
        strokeWidth={bar.live ? 1.4 : 0}
      />
      {bar.outcome ? <circle cx={x} cy={y(bar.bar.high) - 5} r="2.2" fill="var(--color-warn)" /> : null}
    </g>
  );
}

function Ghost({
  bar,
  x,
  y,
  width,
}: {
  bar: DrawBar;
  x: number;
  y: (price: number) => number;
  width: number;
}) {
  const up = bar.close >= bar.open;
  const color = up ? "var(--color-up)" : "var(--color-down)";
  const top = y(Math.max(bar.open, bar.close));
  const bot = y(Math.min(bar.open, bar.close));
  return (
    <g opacity="0.55">
      <line x1={x} x2={x} y1={y(bar.high)} y2={y(bar.low)} stroke={color} strokeWidth="1" strokeDasharray="2 2" />
      <rect x={x - width / 2} y={top} width={width} height={Math.max(1.5, bot - top)} fill={color} opacity="0.35" />
    </g>
  );
}
