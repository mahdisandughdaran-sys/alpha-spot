import { useEffect, useRef } from "react";
import { poolLevels, type LiqLevel, type LiqTape, type LiqTapeCell } from "@/lib/crypto/liq-tape";
import { useI18n } from "@/lib/i18n/locale";
import { formatUsd } from "./format";

const HOUR = 3_600_000;

/** Paints a LiqTape. It does not fetch. Swap the tape builder, not this view. */
export function LiqTapeChart({ tape }: { tape: LiqTape }) {
  const { tr } = useI18n();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const frame = wrap.current;
    const node = canvas.current;
    if (!frame || !node) return;
    const paint = () => drawTape(node, tape, frame.clientWidth);
    paint();
    const obs = new ResizeObserver(paint);
    obs.observe(frame);
    return () => obs.disconnect();
  }, [tape]);

  const pools = poolLevels(tape);
  const headline = pools.map((level) => `$${formatUsd(level.price)}`).join(tr(" و ", " and "));
  const title = headline
    ? tr(`سطوح لیکوییدیشن ${tape.symbol}: ${headline}`, `${tape.symbol} liquidation levels: ${headline}`)
    : tr(`سطوح لیکوییدیشن ${tape.symbol}`, `${tape.symbol} liquidation levels`);
  const caption =
    tape.source === "feed"
      ? tr("لیکوییدیشن تخمینی، ۲۴ ساعت اخیر. هرچه روشن‌تر، بیشتر.", "Estimated liquidations, last 24 hours. The brighter, the more.")
      : tr(
          "چارچوب است: روشنایی از مدل اهرم روی ۲۴ کندل پخش شده، نه فید لیکوییدیشن. فید را در projectEstimatedTape عوض کنید.",
          "Scaffold: brightness is the leverage model spread across 24 candles, not a liquidation feed. Replace projectEstimatedTape.",
        );

  return (
    <figure className="overflow-hidden rounded-lg bg-[#070b12] text-white">
      <figcaption className="px-4 pt-4">
        <h5 className="text-base font-medium tracking-tight">{title}</h5>
        <p className="mt-1 text-xs text-white/55">{caption}</p>
      </figcaption>
      <div ref={wrap} className="mt-3 h-[300px] w-full">
        <canvas ref={canvas} className="block h-full w-full" />
      </div>
    </figure>
  );
}

function drawTape(canvas: HTMLCanvasElement, tape: LiqTape, width: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(280, width);
  const h = 300;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const plot = { x: 10, y: 8, w: w - 108, h: h - 36 };
  ctx.clearRect(0, 0, w, h);
  roundRect(ctx, 0, 0, w, h, 0);
  ctx.fillStyle = "#071018";
  ctx.fill();

  const span = tape.priceMax - tape.priceMin || 1;
  const yOf = (price: number) => plot.y + ((tape.priceMax - price) / span) * plot.h;
  const times = bucketTimes(tape);
  const t0 = times[0] ?? 0;
  const t1 = (times.at(-1) ?? t0) + HOUR;
  const xOf = (t: number) => plot.x + ((t - t0) / Math.max(t1 - t0, 1)) * plot.w;
  const rowH = Math.max(1.5, plot.h / 72);

  ctx.save();
  roundRect(ctx, plot.x, plot.y, plot.w, plot.h, 8);
  ctx.clip();
  ctx.fillStyle = "#071422";
  ctx.fillRect(plot.x, plot.y, plot.w, plot.h);
  for (let i = 0; i < 90; i++) {
    const y = plot.y + ((i + 0.5) / 90) * plot.h;
    ctx.fillStyle = i % 2 === 0 ? "rgba(36, 92, 168, 0.28)" : "rgba(18, 58, 120, 0.18)";
    ctx.fillRect(plot.x, y, plot.w, Math.max(1, plot.h / 90));
  }
  for (const cell of tape.cells) {
    const x = xOf(cell.t);
    const next = xOf(cell.t + HOUR);
    ctx.fillStyle = heatColor(cell);
    ctx.fillRect(x, yOf(cell.price) - rowH / 2, Math.max(1, next - x), rowH);
  }
  drawCandles(ctx, tape, xOf, yOf, plot.w / Math.max(tape.candles.length, 1));
  const spot = tape.levels.find((level) => level.kind === "spot");
  if (spot) {
    ctx.setLineDash([2, 4]);
    ctx.strokeStyle = "rgba(150, 190, 255, 0.55)";
    ctx.beginPath();
    ctx.moveTo(plot.x, yOf(spot.price));
    ctx.lineTo(plot.x + plot.w, yOf(spot.price));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  ctx.font = "11px \"IBM Plex Mono\", ui-monospace, monospace";
  ctx.textBaseline = "middle";
  const chips = placeChips(tape.levels, yOf, plot.y, plot.y + plot.h);
  for (const tick of priceTicks(tape.priceMin, tape.priceMax)) {
    const y = yOf(tick);
    if (y < plot.y || y > plot.y + plot.h) continue;
    if (chips.some((chip) => Math.abs(chip.y - y) < 14)) continue;
    ctx.fillStyle = "rgba(180, 198, 220, 0.72)";
    ctx.textAlign = "left";
    ctx.fillText(axisPrice(tick), plot.x + plot.w + 10, y);
  }
  for (const chip of chips) drawChip(ctx, chip, plot.x + plot.w + 8);

  ctx.fillStyle = "rgba(180, 198, 220, 0.72)";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const stamps = times.filter((_, i) => i % Math.ceil(times.length / 6) === 0);
  for (const t of stamps) {
    const x = xOf(t + HOUR / 2);
    if (x < plot.x + 16 || x > plot.x + plot.w - 16) continue;
    ctx.fillText(hourLabel(t), x, h - 10);
  }
}

function bucketTimes(tape: LiqTape): number[] {
  const set = new Set<number>([...tape.candles.map((bar) => bar.t), ...tape.cells.map((cell) => cell.t)]);
  const times = [...set].sort((a, b) => a - b);
  return times.length ? times : [Date.now() - 23 * HOUR];
}

function drawCandles(
  ctx: CanvasRenderingContext2D,
  tape: LiqTape,
  xOf: (t: number) => number,
  yOf: (price: number) => number,
  slot: number,
) {
  const bodyW = Math.max(2, Math.min(7, slot * 0.45));
  for (const bar of tape.candles) {
    const x = xOf(bar.t + HOUR / 2);
    const up = bar.close >= bar.open;
    ctx.strokeStyle = up ? "#3ee0a2" : "#ff4d67";
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.moveTo(x, yOf(bar.high));
    ctx.lineTo(x, yOf(bar.low));
    ctx.stroke();
    const top = yOf(Math.max(bar.open, bar.close));
    const bot = yOf(Math.min(bar.open, bar.close));
    ctx.fillRect(x - bodyW / 2, top, bodyW, Math.max(1, bot - top));
  }
}

function heatColor(cell: LiqTapeCell): string {
  const t = Math.max(0, Math.min(1, cell.intensity));
  const hot = t * t;
  const r = Math.round(12 + hot * 236);
  const g = Math.round(48 + t * 120 + (t > 0.7 ? (t - 0.7) * 300 : 0));
  const b = Math.round(150 + t * 70 - hot * 150);
  return `rgba(${r}, ${g}, ${b}, ${0.22 + t * 0.78})`;
}

function priceTicks(min: number, max: number): number[] {
  const span = max - min;
  if (!(span > 0)) return [];
  const step = niceStep(span / 4);
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let price = start; price < max && ticks.length < 6; price += step) ticks.push(price);
  return ticks;
}

function niceStep(rough: number): number {
  const pow = 10 ** Math.floor(Math.log10(Math.max(rough, 1e-9)));
  const n = rough / pow;
  const m = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10;
  return m * pow;
}

function axisPrice(price: number): string {
  if (price >= 1000) return Math.round(price).toLocaleString("en-US");
  if (price >= 1) return price.toFixed(2);
  return price.toPrecision(3);
}

type Placed = LiqLevel & { y: number };

function placeChips(levels: LiqLevel[], yOf: (price: number) => number, top: number, bottom: number): Placed[] {
  const chips = levels
    .map((level) => ({ ...level, y: Math.min(bottom - 10, Math.max(top + 10, yOf(level.price))) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < chips.length; i++) {
    const prev = chips[i - 1]!;
    const chip = chips[i]!;
    if (chip.y < prev.y + 22) chip.y = prev.y + 22;
  }
  if (chips.length && chips[chips.length - 1]!.y > bottom - 10) {
    chips[chips.length - 1]!.y = bottom - 10;
    for (let i = chips.length - 2; i >= 0; i--) {
      const next = chips[i + 1]!;
      const chip = chips[i]!;
      if (chip.y > next.y - 22) chip.y = next.y - 22;
    }
  }
  return chips;
}

function drawChip(ctx: CanvasRenderingContext2D, chip: Placed, x: number) {
  const label = axisPrice(chip.price);
  const width = Math.max(62, ctx.measureText(label).width + 14);
  const y = chip.y - 9;
  ctx.fillStyle = chip.kind === "spot" ? "#2f6fed" : "#f5d90a";
  roundRect(ctx, x, y, width, 18, 5);
  ctx.fill();
  ctx.fillStyle = chip.kind === "spot" ? "#ffffff" : "#1a1400";
  ctx.textAlign = "center";
  ctx.fillText(label, x + width / 2, chip.y);
}

function hourLabel(t: number): string {
  const d = new Date(t);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
