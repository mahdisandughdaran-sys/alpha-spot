import type { Candle, IntervalId } from "./ta.ts";

export type PatternId =
  | "hammer"
  | "hanging-man"
  | "inverted-hammer"
  | "shooting-star"
  | "bull-engulf"
  | "bear-engulf"
  | "piercing"
  | "dark-cloud"
  | "morning-star"
  | "evening-star"
  | "three-white"
  | "three-black"
  | "bull-harami"
  | "bear-harami"
  | "dragonfly"
  | "gravestone"
  | "bull-marubozu"
  | "bear-marubozu"
  | "spinning-top"
  | "doji"
  | "tweezer-bottom"
  | "tweezer-top"
  | "three-inside-up"
  | "three-inside-down"
  | "bull-belt"
  | "bear-belt";

export type PatternBias = "bull" | "bear" | "neutral";

export type SketchBar = { o: number; h: number; l: number; c: number };

export type PatternInfo = {
  id: PatternId;
  nameFa: string;
  nameEn: string;
  bias: PatternBias;
  bars: 1 | 2 | 3;
  lessonFa: string;
  lessonEn: string;
  sketch: SketchBar[];
};

export const PATTERNS: PatternInfo[] = [
  {
    id: "hammer",
    nameFa: "چکش",
    nameEn: "Hammer",
    bias: "bull",
    bars: 1,
    lessonFa: "بعد از چند کندل پایین، بدنه کوچک بالای دامنه می‌نشیند و سایه پایین دست‌کم دو برابر بدنه است. فروشنده قیمت را برده پایین و همان کندل برگردانده شده. تا بسته شدن کندل بعدی بالای این بدنه، فقط یک شکل است.",
    lessonEn: "After a decline, a small body sits at the top of the range and the lower wick is at least twice the body. Sellers pushed price down and that same candle was bought back. Until the next close finishes above this body, it is only a shape.",
    sketch: [{ o: 0.7, h: 0.78, l: 0.16, c: 0.74 }],
  },
  {
    id: "hanging-man",
    nameFa: "مرد به‌دارآویخته",
    nameEn: "Hanging man",
    bias: "bear",
    bars: 1,
    lessonFa: "همان شکل چکش است، ولی بعد از صعود. سایه پایین بلند یعنی در اوج، فروش جدی آمده و خریدار فقط بدنه را بالا نگه داشته. تأییدش کندل بعدی است که زیر بدنه ببندد.",
    lessonEn: "The same shape as a hammer, but after a rise. The long lower wick means real selling showed up at the highs and buyers only held the body up. Confirmation is the next candle closing under the body.",
    sketch: [{ o: 0.74, h: 0.8, l: 0.18, c: 0.68 }],
  },
  {
    id: "inverted-hammer",
    nameFa: "چکش وارونه",
    nameEn: "Inverted hammer",
    bias: "bull",
    bars: 1,
    lessonFa: "بعد از نزول، سایه بالا بلند و بدنه کوچک در کف دامنه است. خریدار یک بار قیمت را بالا برده، ولی هنوز بالای بدنه نگه داشته نشده. بدون کندل تأییدی، برگشت حساب نمی‌شود.",
    lessonEn: "After a drop, the upper wick is long and the small body sits at the bottom of the range. Buyers lifted price once, but it was not held above the body. Without a confirming candle, it is not a reversal.",
    sketch: [{ o: 0.28, h: 0.84, l: 0.2, c: 0.34 }],
  },
  {
    id: "shooting-star",
    nameFa: "ستاره ثاقب",
    nameEn: "Shooting star",
    bias: "bear",
    bars: 1,
    lessonFa: "بعد از صعود، قیمت بالا رفته و تا نزدیک کف بدنه برگشته. سایه بالا دست‌کم دو برابر بدنه است. یعنی در سقف، عرضه غلبه کرده. ورود فقط بعد از بسته شدن کندل بعدی زیر بدنه معنی دارد.",
    lessonEn: "After a rise, price spiked and came back near the bottom of the body. The upper wick is at least twice the body. Supply won at the high. It only means something after the next candle closes under the body.",
    sketch: [{ o: 0.34, h: 0.86, l: 0.24, c: 0.28 }],
  },
  {
    id: "bull-engulf",
    nameFa: "پوشای صعودی",
    nameEn: "Bullish engulfing",
    bias: "bull",
    bars: 2,
    lessonFa: "کندل اول نزولی است و بدنه کندل بعدی صعودی، کل آن بدنه را می‌پوشاند. کنترل از فروشنده به خریدار برگشته، به شرطی که قبلش بازار پایین آمده باشد. پوشاندن سایه لازم نیست؛ معیار بدنه است.",
    lessonEn: "The first candle is bearish and the next bullish body covers that whole body. Control has passed from sellers to buyers, provided the market was falling before it. Wicks do not need to be covered; the body is the rule.",
    sketch: [
      { o: 0.62, h: 0.7, l: 0.28, c: 0.34 },
      { o: 0.3, h: 0.78, l: 0.24, c: 0.72 },
    ],
  },
  {
    id: "bear-engulf",
    nameFa: "پوشای نزولی",
    nameEn: "Bearish engulfing",
    bias: "bear",
    bars: 2,
    lessonFa: "بدنه نزولی کندل دوم، بدنه صعودی کندل اول را کامل می‌پوشاند و قبلش قیمت بالا آمده. یک کندل مخالف کافی نیست اگر بدنه قبلی را نپوشاند.",
    lessonEn: "The second candle’s bearish body fully covers the first bullish body, and price had been rising. One opposing candle is not enough if it does not cover the prior body.",
    sketch: [
      { o: 0.34, h: 0.72, l: 0.26, c: 0.64 },
      { o: 0.7, h: 0.76, l: 0.22, c: 0.28 },
    ],
  },
  {
    id: "piercing",
    nameFa: "خط نافذ",
    nameEn: "Piercing line",
    bias: "bull",
    bars: 2,
    lessonFa: "بعد از نزول، کندل صعودی پایین‌تر از بستن قبلی باز می‌شود و بالای نیمه بدنه نزولی قبل می‌بندد، ولی از سقف آن بدنه رد نمی‌شود. اگر تا نیمه نرسد، پوشا یا نافذ نیست.",
    lessonEn: "After a drop, a bullish candle opens under the prior close and finishes above the midpoint of that bearish body, without clearing its open. If it does not pass the midpoint, it is neither a piercing line nor an engulfing.",
    sketch: [
      { o: 0.74, h: 0.8, l: 0.3, c: 0.34 },
      { o: 0.26, h: 0.64, l: 0.2, c: 0.58 },
    ],
  },
  {
    id: "dark-cloud",
    nameFa: "ابر تیره",
    nameEn: "Dark cloud cover",
    bias: "bear",
    bars: 2,
    lessonFa: "آینه خط نافذ بعد از صعود: کندل نزولی بالای بستن قبلی باز می‌شود و زیر نیمه بدنه صعودی قبل می‌بندد. بسته شدن فقط کمی داخل بدنه قبلی کافی نیست.",
    lessonEn: "The mirror of a piercing line after a rise: a bearish candle opens above the prior close and finishes under the midpoint of that bullish body. Closing only slightly inside the prior body is not enough.",
    sketch: [
      { o: 0.3, h: 0.72, l: 0.22, c: 0.68 },
      { o: 0.78, h: 0.84, l: 0.36, c: 0.44 },
    ],
  },
  {
    id: "morning-star",
    nameFa: "ستاره صبحگاهی",
    nameEn: "Morning star",
    bias: "bull",
    bars: 3,
    lessonFa: "سه کندل: نزولی با بدنه بزرگ، کندل کوچک که پایین همان محدوده می‌ایستد، بعد صعودی که بالای نیمه بدنه اول می‌بندد. کندل وسط تردید است، نه خودش سیگنال.",
    lessonEn: "Three candles: a large bearish body, a small candle that stalls under that range, then a bullish close above the midpoint of the first body. The middle candle is hesitation, not a signal by itself.",
    sketch: [
      { o: 0.78, h: 0.84, l: 0.4, c: 0.44 },
      { o: 0.36, h: 0.42, l: 0.24, c: 0.32 },
      { o: 0.34, h: 0.76, l: 0.28, c: 0.7 },
    ],
  },
  {
    id: "evening-star",
    nameFa: "ستاره شامگاهی",
    nameEn: "Evening star",
    bias: "bear",
    bars: 3,
    lessonFa: "بعد از صعود: بدنه صعودی بزرگ، کندل کوچک بالا، سپس نزولی که زیر نیمه بدنه اول می‌بندد. در بازار شبانهٔ کریپتو گپ لازم نیست؛ جای کندل کوچک و بستن کندل سوم معیار است.",
    lessonEn: "After a rise: a large bullish body, a small candle up high, then a bearish close under the midpoint of the first body. Crypto does not need a gap; the small candle’s place and the third close are the rule.",
    sketch: [
      { o: 0.28, h: 0.62, l: 0.22, c: 0.58 },
      { o: 0.66, h: 0.8, l: 0.6, c: 0.72 },
      { o: 0.7, h: 0.76, l: 0.26, c: 0.32 },
    ],
  },
  {
    id: "three-white",
    nameFa: "سه سرباز سفید",
    nameEn: "Three white soldiers",
    bias: "bull",
    bars: 3,
    lessonFa: "سه بدنه صعودی پشت سر هم، هر کدام بالاتر می‌بندد و نزدیک بالای دامنه خودش است، و هر باز شدن داخل بدنه قبلی است. اگر سایه‌ها از بدنه بلندتر باشند، این الگو نیست.",
    lessonEn: "Three bullish bodies in a row, each closing higher and near its own high, each opening inside the prior body. If the wicks are longer than the bodies, it is not this pattern.",
    sketch: [
      { o: 0.2, h: 0.42, l: 0.16, c: 0.38 },
      { o: 0.34, h: 0.6, l: 0.3, c: 0.56 },
      { o: 0.5, h: 0.82, l: 0.46, c: 0.78 },
    ],
  },
  {
    id: "three-black",
    nameFa: "سه کلاغ سیاه",
    nameEn: "Three black crows",
    bias: "bear",
    bars: 3,
    lessonFa: "سه بدنه نزولی پشت سر هم بعد از بالا رفتن قیمت. هر بستن پایین‌تر است و هر باز شدن داخل بدنه قبلی. سه کندل قرمز پراکنده با سایه بلند این نام را نمی‌گیرند.",
    lessonEn: "Three bearish bodies in a row after price has been rising. Each close is lower and each open is inside the prior body. Three scattered red candles with long wicks do not take this name.",
    sketch: [
      { o: 0.8, h: 0.86, l: 0.58, c: 0.62 },
      { o: 0.66, h: 0.7, l: 0.4, c: 0.44 },
      { o: 0.5, h: 0.54, l: 0.18, c: 0.22 },
    ],
  },
  {
    id: "bull-harami",
    nameFa: "هارامی صعودی",
    nameEn: "Bullish harami",
    bias: "bull",
    bars: 2,
    lessonFa: "بدنه کوچک صعودی کاملاً داخل بدنه بزرگ نزولی قبلی جا می‌شود. یعنی فشار فروش کند شده، نه اینکه خریدار هنوز بازار را گرفته باشد. از پوشا ضعیف‌تر است.",
    lessonEn: "A small bullish body sits entirely inside the prior large bearish body. Selling has slowed; buyers have not taken the market yet. It is weaker than an engulfing pattern.",
    sketch: [
      { o: 0.78, h: 0.84, l: 0.2, c: 0.26 },
      { o: 0.4, h: 0.52, l: 0.36, c: 0.48 },
    ],
  },
  {
    id: "bear-harami",
    nameFa: "هارامی نزولی",
    nameEn: "Bearish harami",
    bias: "bear",
    bars: 2,
    lessonFa: "بدنه کوچک نزولی داخل بدنه بزرگ صعودی قبلی است، بعد از بالا آمدن قیمت. مکث داخل روند است. تا وقتی کف بدنه مادر شکسته نشود، حکم فروش نیست.",
    lessonEn: "A small bearish body is inside the prior large bullish body, after a rise. It is a pause inside the trend. It is not a sell call until the mother candle’s low breaks.",
    sketch: [
      { o: 0.24, h: 0.82, l: 0.18, c: 0.76 },
      { o: 0.58, h: 0.64, l: 0.46, c: 0.5 },
    ],
  },
  {
    id: "dragonfly",
    nameFa: "دوجی سنجاقک",
    nameEn: "Dragonfly doji",
    bias: "bull",
    bars: 1,
    lessonFa: "باز، بسته و سقف تقریباً یکی‌اند و سایه پایین بیشتر دامنه را ساخته. خریدار کف را پس گرفته. اگر این شکل وسط یک محدوده بی‌جهت بیاید، با چکش بعد از نزول یکی نیست.",
    lessonEn: "Open, close, and high are almost the same, and the lower wick is most of the range. Buyers reclaimed the low. In a directionless range this is not the same thing as a hammer after a decline.",
    sketch: [{ o: 0.74, h: 0.78, l: 0.14, c: 0.76 }],
  },
  {
    id: "gravestone",
    nameFa: "دوجی سنگ قبر",
    nameEn: "Gravestone doji",
    bias: "bear",
    bars: 1,
    lessonFa: "باز، بسته و کف تقریباً یکی‌اند و سایه بالا بلند است. قیمت بالا رد شده و به همان نقطه برگشته. این رد شدن است، نه به‌تنهایی دستور فروش.",
    lessonEn: "Open, close, and low are almost the same, with a long upper wick. Price was rejected and came back to the same point. That is a rejection, not a sell order by itself.",
    sketch: [{ o: 0.26, h: 0.86, l: 0.22, c: 0.28 }],
  },
  {
    id: "bull-marubozu",
    nameFa: "ماروبوزو صعودی",
    nameEn: "Bullish marubozu",
    bias: "bull",
    bars: 1,
    lessonFa: "بدنه صعودی تقریباً تمام دامنه است و سایه‌ها کوتاه‌اند. از اول تا آخر کندل خریدار غالب بوده. محل کندل مهم است: وسط سقوط، فقط یک کندل قوی است نه کف.",
    lessonEn: "The bullish body is almost the whole range and the wicks are short. Buyers led from the open to the close. Place matters: in the middle of a drop it is only a strong candle, not a bottom.",
    sketch: [{ o: 0.18, h: 0.84, l: 0.14, c: 0.8 }],
  },
  {
    id: "bear-marubozu",
    nameFa: "ماروبوزو نزولی",
    nameEn: "Bearish marubozu",
    bias: "bear",
    bars: 1,
    lessonFa: "بدنه نزولی تقریباً تمام فاصله سقف تا کف است. فروشنده کندل را بسته پایین تحویل داده. بدون سطح قبلی، این فقط توصیف قدرت همان کندل است.",
    lessonEn: "The bearish body is almost the entire high-to-low distance. Sellers handed the candle back near the low. Without a prior level, this only describes the strength of that candle.",
    sketch: [{ o: 0.82, h: 0.86, l: 0.16, c: 0.2 }],
  },
  {
    id: "spinning-top",
    nameFa: "فرفره",
    nameEn: "Spinning top",
    bias: "neutral",
    bars: 1,
    lessonFa: "بدنه کوچک است و هر دو سایه از بدنه بلندترند، ولی به درازای دوجی یک‌طرفه نیست. بازار در آن کندل به توافق نرسیده. جهت قبلی را عوض نمی‌کند.",
    lessonEn: "The body is small and both wicks are longer than the body, without becoming a one-sided doji. That candle did not reach an agreement. It does not reverse the prior direction.",
    sketch: [{ o: 0.46, h: 0.82, l: 0.18, c: 0.54 }],
  },
  {
    id: "doji",
    nameFa: "دوجی",
    nameEn: "Doji",
    bias: "neutral",
    bars: 1,
    lessonFa: "بدنه نسبت به کل دامنه خیلی نازک است؛ باز و بسته تقریباً یکی است و هر دو سایه دیده‌می‌شوند. یعنی در آن کندل کسی بازار را نبست. دوجی وسط روند به‌تنهایی برگشت نیست.",
    lessonEn: "The body is very thin against the whole range; open and close are almost the same and both wicks show. Nobody closed the market in that candle. A doji in the middle of a trend is not a reversal by itself.",
    sketch: [{ o: 0.5, h: 0.78, l: 0.22, c: 0.52 }],
  },
  {
    id: "tweezer-bottom",
    nameFa: "انبرک کف",
    nameEn: "Tweezer bottom",
    bias: "bull",
    bars: 2,
    lessonFa: "بعد از نزول، کف دو کندل تقریباً یکی است: اولی نزولی و دومی صعودی که بالاتر می‌بندد. یعنی همان قیمت پایین دو بار رد شده. تا وقتی بالای بدنهٔ دوم بسته نشود، فقط یک کف دوباره دیده‌شده است.",
    lessonEn: "After a drop, two lows land almost on the same price: a bearish candle, then a bullish one that closes higher. That low was rejected twice. Until price closes above the second body, it is only a retested low.",
    sketch: [
      { o: 0.72, h: 0.78, l: 0.22, c: 0.34 },
      { o: 0.3, h: 0.68, l: 0.22, c: 0.62 },
    ],
  },
  {
    id: "tweezer-top",
    nameFa: "انبرک سقف",
    nameEn: "Tweezer top",
    bias: "bear",
    bars: 2,
    lessonFa: "بعد از صعود، سقف دو کندل تقریباً یکی است. کندل دوم نزولی است و پایین‌تر از بستن قبلی تمام می‌شود. سقف دو بار پس زده شده، نه اینکه فروش از قبل تمام شده باشد.",
    lessonEn: "After a rise, two highs land almost on the same price. The second candle is bearish and finishes under the prior close. The high was rejected twice; selling is not already finished.",
    sketch: [
      { o: 0.32, h: 0.8, l: 0.26, c: 0.7 },
      { o: 0.74, h: 0.8, l: 0.34, c: 0.4 },
    ],
  },
  {
    id: "three-inside-up",
    nameFa: "سه داخل صعودی",
    nameEn: "Three inside up",
    bias: "bull",
    bars: 3,
    lessonFa: "هارامی صعودی به‌تنهایی مکث است. اینجا کندل سوم صعودی بالای سقف بدنهٔ مادر می‌بندد. یعنی تردید داخل کندل نزولی، با یک بستن بالاتر تأیید شده. هنوز دستور خرید نیست.",
    lessonEn: "A bullish harami alone is a pause. Here the third candle closes above the mother candle’s body. The hesitation inside the bearish candle was confirmed by a higher close. It is still not a buy order.",
    sketch: [
      { o: 0.78, h: 0.84, l: 0.22, c: 0.28 },
      { o: 0.4, h: 0.52, l: 0.36, c: 0.48 },
      { o: 0.46, h: 0.86, l: 0.42, c: 0.8 },
    ],
  },
  {
    id: "three-inside-down",
    nameFa: "سه داخل نزولی",
    nameEn: "Three inside down",
    bias: "bear",
    bars: 3,
    lessonFa: "بدنهٔ کوچک نزولی داخل بدنهٔ صعودی بزرگ می‌نشیند و کندل سوم زیر کف همان بدنه می‌بندد. مکث سقف، فقط وقتی این بستن را داشته باشد این نام را می‌گیرد.",
    lessonEn: "A small bearish body sits inside a large bullish body, and the third candle closes under that body. A pause at the highs takes this name only with that close.",
    sketch: [
      { o: 0.26, h: 0.8, l: 0.2, c: 0.74 },
      { o: 0.58, h: 0.66, l: 0.48, c: 0.52 },
      { o: 0.54, h: 0.58, l: 0.16, c: 0.22 },
    ],
  },
  {
    id: "bull-belt",
    nameFa: "کمربند صعودی",
    nameEn: "Bullish belt hold",
    bias: "bull",
    bars: 1,
    lessonFa: "بعد از نزول، کندل صعودی از کف خودش باز می‌شود و بدنه تقریباً تا سقف می‌رود. سایهٔ پایین ندارد؛ خریدار از اولین قیمت کندل غالب بوده. اگر وسط یک سقوط تند باشد، فقط قدرت همان کندل است.",
    lessonEn: "After a drop, a bullish candle opens at its own low and the body runs almost to the high. There is no lower wick; buyers led from the first price of that candle. In a hard selloff it is only that candle’s strength.",
    sketch: [{ o: 0.2, h: 0.84, l: 0.18, c: 0.78 }],
  },
  {
    id: "bear-belt",
    nameFa: "کمربند نزولی",
    nameEn: "Bearish belt hold",
    bias: "bear",
    bars: 1,
    lessonFa: "بعد از صعود، کندل نزولی از سقف خودش باز می‌شود و نزدیک کف بسته می‌شود. سایهٔ بالا کوتاه است. عرضه از ابتدای کندل دست بالا را داشته. بدون بستن کندل بعد، برگشت قطعی نیست.",
    lessonEn: "After a rise, a bearish candle opens at its own high and closes near the low. The upper wick is short. Supply led from the open. Without the next close, the reversal is not settled.",
    sketch: [{ o: 0.82, h: 0.86, l: 0.18, c: 0.24 }],
  },
];

const BY_ID = new Map(PATTERNS.map((row) => [row.id, row]));

export function patternInfo(id: PatternId): PatternInfo {
  const row = BY_ID.get(id);
  if (!row) throw new Error(id);
  return row;
}

type Parts = {
  bodyTop: number;
  bodyBot: number;
  body: number;
  range: number;
  upper: number;
  lower: number;
  bull: boolean;
  bear: boolean;
  ratio: number;
};

function parts(candle: Candle): Parts | null {
  const bodyTop = Math.max(candle.open, candle.close);
  const bodyBot = Math.min(candle.open, candle.close);
  const body = bodyTop - bodyBot;
  const range = candle.high - candle.low;
  if (!(range > 0) || !Number.isFinite(range)) return null;
  return {
    bodyTop,
    bodyBot,
    body,
    range,
    upper: candle.high - bodyTop,
    lower: bodyBot - candle.low,
    bull: candle.close > candle.open,
    bear: candle.close < candle.open,
    ratio: body / range,
  };
}

function trendBefore(candles: Candle[], first: number): "up" | "down" | "flat" {
  const end = first;
  const start = Math.max(0, end - 5);
  if (end - start < 3) return "flat";
  const a = candles[start]?.close ?? 0;
  const b = candles[end - 1]?.close ?? 0;
  if (!(a > 0)) return "flat";
  const change = (b - a) / a;
  if (change >= 0.012) return "up";
  if (change <= -0.012) return "down";
  return "flat";
}

function longLower(p: Parts): boolean {
  return p.ratio >= 0.12 && p.ratio <= 0.38 && p.lower >= p.body * 2 && p.upper <= p.body * 0.45 && p.lower / p.range >= 0.5;
}

function longUpper(p: Parts): boolean {
  return p.ratio >= 0.12 && p.ratio <= 0.38 && p.upper >= p.body * 2 && p.lower <= p.body * 0.45 && p.upper / p.range >= 0.5;
}

function insideBody(inner: Parts, outer: Parts): boolean {
  return inner.bodyTop <= outer.bodyTop && inner.bodyBot >= outer.bodyBot && inner.body < outer.body * 0.7 && outer.ratio >= 0.5;
}

function solid(p: Parts, side: "bull" | "bear"): boolean {
  return (side === "bull" ? p.bull : p.bear) && p.ratio >= 0.55 && p.upper <= p.body * 0.55 && p.lower <= p.body * 0.55;
}

export function matches(id: PatternId, candles: Candle[], index: number): boolean {
  const info = BY_ID.get(id);
  if (!info || index < info.bars - 1 || index >= candles.length) return false;
  const current = parts(candles[index]!);
  if (!current) return false;
  const prev = index >= 1 ? parts(candles[index - 1]!) : null;
  const first = index >= 2 ? parts(candles[index - 2]!) : null;
  const trendAt = (barsBack: number) => trendBefore(candles, index - barsBack + 1);

  if (id === "dragonfly") {
    return current.ratio <= 0.12 && current.lower / current.range >= 0.66 && current.upper / current.range <= 0.12;
  }
  if (id === "gravestone") {
    return current.ratio <= 0.12 && current.upper / current.range >= 0.66 && current.lower / current.range <= 0.12;
  }
  if (id === "doji") {
    return (
      current.ratio <= 0.1 &&
      current.upper / current.range >= 0.15 &&
      current.lower / current.range >= 0.15 &&
      !matches("dragonfly", candles, index) &&
      !matches("gravestone", candles, index)
    );
  }
  if (id === "spinning-top") {
    return (
      current.ratio >= 0.1 &&
      current.ratio <= 0.32 &&
      current.upper >= current.body &&
      current.lower >= current.body &&
      !longLower(current) &&
      !longUpper(current)
    );
  }
  if (id === "bull-marubozu") return current.bull && current.ratio >= 0.9;
  if (id === "bear-marubozu") return current.bear && current.ratio >= 0.9;
  if (id === "hammer") return longLower(current) && trendAt(1) === "down";
  if (id === "hanging-man") return longLower(current) && trendAt(1) === "up";
  if (id === "inverted-hammer") return longUpper(current) && trendAt(1) === "down";
  if (id === "shooting-star") return longUpper(current) && trendAt(1) === "up";
  if (id === "bull-belt") {
    return (
      index >= 1 &&
      current.bull &&
      current.ratio >= 0.72 &&
      current.lower / current.range <= 0.06 &&
      current.upper / current.range <= 0.18 &&
      trendAt(1) === "down" &&
      candles[index]!.open <= candles[index - 1]!.close
    );
  }
  if (id === "bear-belt") {
    return (
      index >= 1 &&
      current.bear &&
      current.ratio >= 0.72 &&
      current.lower / current.range <= 0.18 &&
      current.upper / current.range <= 0.06 &&
      trendAt(1) === "up" &&
      candles[index]!.open >= candles[index - 1]!.close
    );
  }
  if (!prev) return false;
  if (id === "bull-engulf") {
    return (
      trendAt(2) === "down" &&
      prev.bear &&
      current.bull &&
      prev.ratio >= 0.28 &&
      current.ratio >= 0.4 &&
      current.bodyBot <= prev.bodyBot &&
      current.bodyTop >= prev.bodyTop &&
      current.body > prev.body
    );
  }
  if (id === "bear-engulf") {
    return (
      trendAt(2) === "up" &&
      prev.bull &&
      current.bear &&
      prev.ratio >= 0.28 &&
      current.ratio >= 0.4 &&
      current.bodyBot <= prev.bodyBot &&
      current.bodyTop >= prev.bodyTop &&
      current.body > prev.body
    );
  }
  if (id === "piercing") {
    const mid = (prev.bodyTop + prev.bodyBot) / 2;
    return (
      trendAt(2) === "down" &&
      prev.bear &&
      prev.ratio >= 0.45 &&
      current.bull &&
      current.body >= prev.body * 0.4 &&
      candles[index]!.open <= prev.bodyBot &&
      current.bodyTop > mid &&
      current.bodyTop < prev.bodyTop
    );
  }
  if (id === "dark-cloud") {
    const mid = (prev.bodyTop + prev.bodyBot) / 2;
    return (
      trendAt(2) === "up" &&
      prev.bull &&
      prev.ratio >= 0.45 &&
      current.bear &&
      current.body >= prev.body * 0.4 &&
      candles[index]!.open >= prev.bodyTop &&
      current.bodyBot < mid &&
      current.bodyBot > prev.bodyBot
    );
  }
  if (id === "bull-harami") return trendAt(2) === "down" && prev.bear && current.bull && insideBody(current, prev);
  if (id === "bear-harami") return trendAt(2) === "up" && prev.bull && current.bear && insideBody(current, prev);
  if (id === "tweezer-bottom" || id === "tweezer-top") {
    const a = candles[index - 1]!;
    const b = candles[index]!;
    const band = Math.max((a.high - a.low + b.high - b.low) / 2, Math.abs(b.close) * 0.0012);
    if (id === "tweezer-bottom") {
      return (
        trendAt(2) === "down" &&
        prev.bear &&
        prev.ratio >= 0.35 &&
        current.bull &&
        current.ratio >= 0.25 &&
        Math.abs(a.low - b.low) <= band * 0.12 &&
        b.close > a.close &&
        b.low <= prev.bodyBot
      );
    }
    return (
      trendAt(2) === "up" &&
      prev.bull &&
      prev.ratio >= 0.35 &&
      current.bear &&
      current.ratio >= 0.25 &&
      Math.abs(a.high - b.high) <= band * 0.12 &&
      b.close < a.close &&
      b.high >= prev.bodyTop
    );
  }
  if (!first) return false;
  if (id === "morning-star") {
    const mid = (first.bodyTop + first.bodyBot) / 2;
    return (
      trendAt(3) === "down" &&
      first.bear &&
      first.ratio >= 0.5 &&
      prev.ratio <= 0.35 &&
      prev.body <= first.body * 0.5 &&
      prev.bodyTop <= first.bodyBot + first.body * 0.2 &&
      current.bull &&
      current.ratio >= 0.4 &&
      current.bodyTop > mid
    );
  }
  if (id === "evening-star") {
    const mid = (first.bodyTop + first.bodyBot) / 2;
    return (
      trendAt(3) === "up" &&
      first.bull &&
      first.ratio >= 0.5 &&
      prev.ratio <= 0.35 &&
      prev.body <= first.body * 0.5 &&
      prev.bodyBot >= first.bodyTop - first.body * 0.2 &&
      current.bear &&
      current.ratio >= 0.4 &&
      current.bodyBot < mid
    );
  }
  if (id === "three-white") {
    return (
      trendAt(3) !== "up" &&
      solid(first, "bull") &&
      solid(prev, "bull") &&
      solid(current, "bull") &&
      candles[index - 1]!.close > candles[index - 2]!.close &&
      candles[index]!.close > candles[index - 1]!.close &&
      candles[index - 1]!.open <= first.bodyTop &&
      candles[index - 1]!.open >= first.bodyBot &&
      candles[index]!.open <= prev.bodyTop &&
      candles[index]!.open >= prev.bodyBot
    );
  }
  if (id === "three-black") {
    return (
      trendAt(3) !== "down" &&
      solid(first, "bear") &&
      solid(prev, "bear") &&
      solid(current, "bear") &&
      candles[index - 1]!.close < candles[index - 2]!.close &&
      candles[index]!.close < candles[index - 1]!.close &&
      candles[index - 1]!.open <= first.bodyTop &&
      candles[index - 1]!.open >= first.bodyBot &&
      candles[index]!.open <= prev.bodyTop &&
      candles[index]!.open >= prev.bodyBot
    );
  }
  if (id === "three-inside-up") {
    return (
      trendAt(3) === "down" &&
      first.bear &&
      first.ratio >= 0.45 &&
      prev.bull &&
      insideBody(prev, first) &&
      current.bull &&
      current.ratio >= 0.35 &&
      candles[index]!.close > first.bodyTop
    );
  }
  if (id === "three-inside-down") {
    return (
      trendAt(3) === "up" &&
      first.bull &&
      first.ratio >= 0.45 &&
      prev.bear &&
      insideBody(prev, first) &&
      current.bear &&
      current.ratio >= 0.35 &&
      candles[index]!.close < first.bodyBot
    );
  }
  return false;
}

export type StudyHit = {
  id: PatternId;
  ago: number;
  span: number;
  bias: PatternBias;
  /** Indexes into `chart` when the candles are inside that window. Empty when the hit is older. */
  marks: number[];
  /** Open time of the candle that completes the pattern. */
  t: number;
};

export type StudyCandle = {
  t: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export type LastClosedRead = {
  bodyPct: number;
  upperPct: number;
  lowerPct: number;
  bull: boolean;
  names: PatternId[];
};

export type CandleStudy = {
  symbol: string;
  interval: IntervalId;
  live: boolean;
  lastPrice: number;
  change: number;
  chart: StudyCandle[];
  hits: StudyHit[];
  lastClosed: LastClosedRead;
};

const CHART = 56;
const MAX_PER_PATTERN = 12;

function namesOn(candles: Candle[], index: number): PatternId[] {
  return PATTERNS.filter((row) => row.bars === 1 && matches(row.id, candles, index)).map((row) => row.id);
}

export function studyCandles(input: {
  symbol: string;
  interval: IntervalId;
  candles: Candle[];
  now?: number;
}): CandleStudy | null {
  if (input.candles.length < 12) return null;
  const now = input.now ?? Date.now();
  const last = input.candles[input.candles.length - 1]!;
  const live = last.closeTime > now;
  const closed = live ? input.candles.slice(0, -1) : input.candles.slice();
  if (closed.length < 10) return null;
  const chartSrc = input.candles.slice(-CHART);
  const chartStart = input.candles.length - chartSrc.length;
  const hits: StudyHit[] = [];
  for (const info of PATTERNS) {
    let kept = 0;
    let lastEnd = Infinity;
    for (let i = closed.length - 1; i >= info.bars - 1; i--) {
      if (lastEnd - i < info.bars) continue;
      if (!matches(info.id, closed, i)) continue;
      const marks: number[] = [];
      for (let k = 0; k < info.bars; k++) {
        const local = i - k - chartStart;
        if (local >= 0 && local < chartSrc.length) marks.push(local);
      }
      hits.push({
        id: info.id,
        ago: closed.length - 1 - i,
        span: info.bars,
        bias: info.bias,
        marks: marks.sort((a, b) => a - b),
        t: closed[i]!.t,
      });
      lastEnd = i;
      kept += 1;
      if (kept >= MAX_PER_PATTERN) break;
    }
  }
  hits.sort((a, b) => a.ago - b.ago || a.span - b.span);
  const end = closed.length - 1;
  const read = parts(closed[end]!);
  if (!read) return null;
  const base = live ? closed[end]! : (closed[end - 1] ?? closed[end]!);
  const price = live ? last.close : closed[end]!.close;
  return {
    symbol: input.symbol,
    interval: input.interval,
    live,
    lastPrice: price,
    change: base.close > 0 ? (price - base.close) / base.close : 0,
    chart: chartSrc.map((candle) => ({
      t: candle.t,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
    })),
    hits,
    lastClosed: {
      bodyPct: Math.round(read.ratio * 100),
      upperPct: Math.round((read.upper / read.range) * 100),
      lowerPct: Math.round((read.lower / read.range) * 100),
      bull: read.bull,
      names: namesOn(closed, end),
    },
  };
}
