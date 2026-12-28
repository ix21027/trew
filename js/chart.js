// Графік: тема, індикатори, завантаження свічок і живе оновлення.
import { fetchBars, subBars, onReconnect, barEnd, info, tfOf, oiFloor, FeedError } from './data.js';
import { rgba } from './tools.js';
import { liveGrids, meets } from './grid.js';
import { trendLines, finer, nearest, priceAt, indexAt, timeAt, month } from './trend.js';
import { history, feed, onHistory } from './hist.js';
import { ahead, anchor, count, label } from './wave.js';
import { findZones, liveZones, nearZones } from './zone.js';
import { echo, moved } from './echo.js';
import { findFigures, liveFigures, pickFigures, grade, priceAt as lineAt } from './figure.js';
import { findRanges, rangeNow } from './range.js';
import { seek, interest, perBar, onInterest } from './oi.js';
import { tuned, gridsOf, levelsOf, shownLevels, slot, END, GOAL, FIGURES } from './auto.js';
import { opens } from './markets.js';
import { tr, locale } from './i18n.js';

const K = window.klinecharts, PANE = 'candle_pane';
const FONT = '-apple-system, system-ui, Roboto, Arial, sans-serif';

const BASE = {
  hl: '#142e61', up: '#089981', dn: '#f23645', draw: '#2962ff', area: '#2962ff', last: '#ffffff',
  rsi: '#7e57c2', band: 'rgba(126,87,194,.08)', k: '#2962ff', d: '#ff6d00', atr: '#b22833', hist: ['#26a69a', '#b2dfdb', '#ffcdd2', '#ff5252'],
};
export const THEMES = {
  dark: { ...BASE, name: tr('Темна'), bg: '#0f0f0f', text: '#dbdbdb', muted: '#8c8c8c', grid: 'rgba(242,242,242,.06)', line: '#2e2e2e', cross: '#8c8c8c', tag: '#363636' },
  light: { ...BASE, name: tr('Світла'), bg: '#ffffff', text: '#0f0f0f', muted: '#6a6d78', grid: 'rgba(15,15,15,.06)', line: '#ebebeb', cross: '#9598a1', tag: '#0f0f0f' },
  // сірі й чорні свічки на фіолетовому; панелі навколо графіка темні (shell)
  violet: {
    hl: '#142e61', name: tr('Фіолетова'), bg: '#5c587d', shell: '#1f1f1f', text: '#100f1f', muted: '#100f1f', grid: 'rgba(16,15,31,.06)', line: '#514d70', cross: '#cfcddc', tag: '#142e61',
    up: '#b8b8b8', dn: '#000000', wick: '#b8b8b8', val: '#100f1f', mark: '#b8b8b8', last: '#000000', draw: '#ffffff', area: '#ffffff', lift: true,
    rsi: '#e6dcff', band: 'rgba(255,255,255,.06)', k: '#a9cbff', d: '#fb9800', atr: '#ffb4ab', hist: ['#b8b8b8', '#8f8ca6', '#3a3750', '#000000'],
    lines: {
      EMA: ['#f6c309', '#fb9800', '#fb6500', '#f60c0c', '#ffffff'],
      MA: ['#a9cbff', '#ffffff', '#9ff0d8', '#ffc2dd', '#e6dcff'],
      BOLL: ['#ffb4ab', '#ffffff', '#9ff0d8'],
    },
  },
};
let theme = THEMES.dark;
export const drawColor = () => theme.draw;

const lum = n => [16, 8, 0].reduce((s, sh, i) => { const v = ((n >> sh) & 255) / 255; return s + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
/** Той самий колір, зсунутий до білого (на світлому тлі — до чорного), доки контраст із тлом не досягне ratio. */
export function visible(hex, back, ratio) {
  const bg = lum(parseInt(back.slice(1), 16)) + 0.05, to = bg < 0.4 ? 255 : 0;
  let n = parseInt(hex.slice(1), 16);
  for (let i = 0; i < 20 && (to ? (lum(n) + 0.05) / bg : bg / (lum(n) + 0.05)) < ratio; i++) n = [16, 8, 0].reduce((o, sh) => { const v = (n >> sh) & 255; return o | (Math.round(v + (to - v) * 0.12) << sh); }, 0);
  return '#' + n.toString(16).padStart(6, '0');
}
const inks = new Map();
/** На фіолетовому тлі тьмяні кольори рівнів висвітлюються, доки їх не стане видно. */
export function ink(hex) {
  if (!theme.lift) return hex;
  if (!inks.has(hex)) inks.set(hex, visible(hex, theme.bg, 3));
  return inks.get(hex);
}

// ------------------------------------------------------------ індикатори

/** short — назва в легенді й на смузі десктопа, де вона не збігається з ключем. */
export const INDS = {
  VOL: { name: tr('Об’єм'), short: tr('Об’єм'), main: true, kl: 'TVOL', def: null },
  MA: { name: tr('Ковзна середня (MA)'), main: true, kl: 'MA', def: [50, 200], max: 5, colors: ['#2962ff', '#ff9800', '#9c27b0', '#00bcd4', '#e91e63'] },
  EMA: { name: tr('Експоненційна середня (EMA)'), main: true, kl: 'EMA', def: [25, 60, 120, 240], max: 5, colors: ['#ab47bc', '#26a69a', '#ff7043', '#42a5f5', '#ec407a'] },
  BOLL: { name: tr('Смуги Боллінджера'), main: true, kl: 'BOLL', def: [20, 2], colors: ['#f23645', '#2962ff', '#089981'] },
  GRID: { name: tr('Автофібоначчі'), short: 'Fib', note: tr('чинні сітки й збіги таймфреймів'), main: true, kl: 'TGRID', def: [2], opt: 'fib' },
  QUART: { name: tr('Зони корекції'), short: '%', note: tr('за рівнями минулого падіння'), main: true, kl: 'ECHO', def: null, opt: 'echo' }, // ключ — від попередника: з ним індикатор уже ввімкнено на телефонах
  TREND: { name: tr('Трендові лінії'), short: 'Trend', note: tr('лінії, до яких ціна ще може дійти'), main: true, kl: 'TREND', def: null, opt: 'trend' },
  WAVE: { name: tr('Хвилі Елліотта'), short: 'Elliott', note: tr('імпульс 1–5 і корекція A-B-C'), main: true, kl: 'WAVE', def: null, opt: 'wave' },
  ZONE: { name: tr('Зони дисбалансу'), short: 'Zones', note: tr('звідки почався різкий рух'), main: true, kl: 'ZONES', def: null, opt: 'zone' },
  FIGURE: { name: tr('Технічні фігури'), short: 'Pattern', note: tr('трикутники, прапори, подвійні вершини, Вайкоф'), main: true, kl: 'FIGURES', def: null, opt: 'figure' },
  RSI: { name: 'RSI', kl: 'TRSI', def: [14] },
  MACD: { name: 'MACD', kl: 'TMACD', def: [12, 26, 9] },
  STOCH: { name: tr('Стохастик'), short: 'Stoch', kl: 'TSTOCH', def: [14, 1, 3] },
  ATR: { name: 'ATR', kl: 'TATR', def: [14] },
  CVD: { name: tr('Дельта обсягу (CVD)'), note: tr('покупки мінус продажі, лише Binance'), kl: 'TCVD', def: null },
  OI: { name: tr('Відкритий інтерес і фандинг'), note: tr('OI — інтерес, FR — ставка фандингу'), kl: 'TOI', def: null, net: true },
};

/** Колір чисел у легенді: зелений/червоний або, де задано палітрою, як текст. */
const tone = up => theme.val ?? (up ? theme.up : theme.dn);
const big = v => (v < 0 ? '−' + big(-v) : v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(2) + 'K' : v.toFixed(v < 10 ? 2 : 0));
/** Три значущі цифри: 1.16M, 35.0K, 116K. */
const short = v => { const t = big(v), n = parseFloat(t); return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + t.replace(/[\d.−]/g, ''); };
const note = text => [{ title: '', value: { text, color: theme.muted } }]; // сірий напис у легенді
const signed = (v, text) => ({ title: '', value: { text: (v < 0 ? '−' : '+') + text(Math.abs(v)), color: tone(v >= 0) } });

/** Перша й остання свічки, чия середина справді на екрані. Коли справа порожньо, бібліотека вважає видимими й ті, що за лівим краєм. */
function onScreen() {
  const n = chart.getDataList().length, { realFrom, realTo } = chart.getVisibleRange(), w = chart.getSize('candle_pane', 'main')?.width ?? 0;
  const x = i => chart.convertToPixel({ dataIndex: i }, { paneId: 'candle_pane' }).x;
  let a = Math.max(0, realFrom), b = Math.min(realTo, n) - 1;
  while (a <= b && x(a) < 0) a++;
  while (b >= a && x(b) > w) b--;
  return [a, b];
}

/** Стовпчики від низу панелі: v(i) — висота, up(i) — чи зелений. Найбільший на екрані, але не менший за floor, займає частку part панелі. */
function stand({ ctx, chart, bounding, xAxis }, part, v, up, floor = 0) {
  const { from, to } = chart.getVisibleRange(), [a, b] = onScreen(), w = Math.max(1, chart.getBarSpace().gapBar), H = bounding.height * part;
  let max = floor;
  for (let i = a; i <= b; i++) max = Math.max(max, v(i) ?? 0);
  if (!max) return;
  for (const side of [true, false]) {
    ctx.fillStyle = rgba(side ? theme.up : theme.dn, 0.4);
    for (let i = from; i < to; i++) {
      if (v(i) === undefined || up(i) !== side) continue;
      const hh = Math.max(1, (v(i) / max) * H);
      ctx.fillRect(Math.round(xAxis.convertToPixel(i) - w / 2), bounding.height - hh, w, hh);
    }
  }
}

// Обсяг унизу основного графіка, без власної панелі й без впливу на шкалу цін.
K.registerIndicator({
  name: 'TVOL', shortName: tr('Об’єм'), figures: [], calc: d => d.map(k => ({ v: k.volume, up: k.close >= k.open })),
  createTooltipDataSource({ indicator, crosshair }) {
    const r = indicator.result[crosshair.dataIndex ?? indicator.result.length - 1];
    return { name: tr('Об’єм'), calcParamsText: '', features: [], legends: r ? [{ title: { text: '', color: theme.muted }, value: { text: big(r.v), color: tone(r.up) } }] : [] };
  },
  draw(o) { const r = o.indicator.result; stand(o, 0.17, i => r[i]?.v, i => r[i].up); return true; },
});

const rma = (src, n) => {
  let sum = 0, cnt = 0, prev = null;
  return src.map(v => {
    if (v === null) return null;
    if (prev === null) { sum += v; if (++cnt < n) return null; return (prev = sum / n); }
    return (prev = (prev * (n - 1) + v) / n);
  });
};
const ema = (src, n) => {
  let sum = 0, cnt = 0, prev = null;
  return src.map(v => {
    if (v === null) return null;
    if (prev === null) { sum += v; if (++cnt < n) return null; return (prev = sum / n); }
    return (prev = prev + (v - prev) * (2 / (n + 1)));
  });
};
const sma = (src, n) => src.map((v, i) => {
  if (i < n - 1) return null;
  let s = 0;
  for (let j = i - n + 1; j <= i; j++) { if (src[j] === null) return null; s += src[j]; }
  return s / n;
});
const rows = (n, cols) => Array.from({ length: n }, (_, i) => {
  const o = {};
  for (const [k, a] of Object.entries(cols)) if (a[i] !== null && a[i] !== undefined) o[k] = a[i];
  return o;
});
const bands = (levels, fill) => ({ ctx, bounding, yAxis }) => {
  const ys = levels.map(v => yAxis.convertToPixel(v));
  if (fill) { ctx.fillStyle = theme.lift ? theme.band : fill; ctx.fillRect(0, ys[0], bounding.width, ys.at(-1) - ys[0]); }
  ctx.strokeStyle = theme.muted; ctx.lineWidth = 1; ctx.globalAlpha = 0.6; ctx.setLineDash([4, 4]);
  for (const y of ys) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(bounding.width, y); ctx.stroke(); }
  ctx.setLineDash([]); ctx.globalAlpha = 1;
  return false;
};
const ln = (key, title, role) => ({ key, title, type: 'line', styles: () => ({ color: theme[role] }) });

K.registerIndicator({
  name: 'TRSI', shortName: 'RSI', precision: 2, calcParams: [14], figures: [ln('v', '', 'rsi')],
  calc(d, { calcParams: [n] }) {
    const ch = d.map((k, i) => (i ? k.close - d[i - 1].close : null));
    const g = rma(ch.map(c => (c === null ? null : Math.max(c, 0))), n), l = rma(ch.map(c => (c === null ? null : Math.max(-c, 0))), n);
    return rows(d.length, { v: g.map((x, i) => (x === null ? null : l[i] === 0 ? 100 : 100 - 100 / (1 + x / l[i]))) });
  },
  draw: bands([70, 30], BASE.band),
});
K.registerIndicator({
  name: 'TMACD', shortName: 'MACD', series: 'price', calcParams: [12, 26, 9],
  figures: [
    {
      key: 'h', title: '', type: 'bar', baseValue: 0,
      styles({ data: { prev, current } }) {
        const h = current?.h ?? 0, grow = h >= (prev?.h ?? 0);
        const color = theme.hist[h >= 0 ? (grow ? 0 : 1) : grow ? 2 : 3];
        return { style: 'fill', color, borderColor: color };
      },
    }, ln('m', '', 'k'), ln('s', '', 'd'),
  ],
  calc(d, { calcParams: [f, s, n] }) {
    const c = d.map(k => k.close), a = ema(c, f), b = ema(c, s);
    const m = a.map((x, i) => (x === null || b[i] === null ? null : x - b[i])), sig = ema(m, n);
    return rows(d.length, { m, s: sig, h: m.map((x, i) => (x === null || sig[i] === null ? null : x - sig[i])) });
  },
});
K.registerIndicator({
  name: 'TSTOCH', shortName: 'Stoch', precision: 2, calcParams: [14, 1, 3], figures: [ln('k', '', 'k'), ln('d', '', 'd')],
  calc(d, { calcParams: [n, sk, sd] }) {
    const raw = d.map((k, i) => {
      if (i < n - 1) return null;
      let hi = -Infinity, lo = Infinity;
      for (let j = i - n + 1; j <= i; j++) { hi = Math.max(hi, d[j].high); lo = Math.min(lo, d[j].low); }
      return hi === lo ? 50 : ((k.close - lo) / (hi - lo)) * 100;
    });
    const k = sma(raw, sk);
    return rows(d.length, { k, d: sma(k, sd) });
  },
  draw: bands([80, 20], 'rgba(33,150,243,.08)'),
});
K.registerIndicator({
  name: 'TATR', shortName: 'ATR', series: 'price', calcParams: [14], figures: [ln('v', '', 'atr')],
  calc: (d, { calcParams: [n] }) => rows(d.length, { v: rma(d.map((k, i) => (i ? Math.max(k.high - k.low, Math.abs(k.high - d[i - 1].close), Math.abs(k.low - d[i - 1].close)) : k.high - k.low)), n) }),
});

// Дельта обсягу: скільки купили ринковими ордерами мінус скільки продали. Стовпчик — за свічку, лінія — сума.
let zero = { key: '', t: 0 }; // звідки рахується сума: щоб дотягнута історія не зсувала чисел на шкалі
K.registerIndicator({
  name: 'TCVD', shortName: 'CVD', shouldFormatBigNumber: true, precision: 2, figures: [ln('v', '', 'k')],
  calc(d) {
    const key = cur.id + cur.tf?.id;
    if (zero.key !== key && d.length) zero = { key, t: d[0].timestamp };
    let sum = 0, base = 0;
    const out = d.map(k => {
      if (k.buy === undefined) return {};
      const x = 2 * k.buy - k.volume;
      sum += x; if (k.timestamp < zero.t) base = sum;
      return { v: sum, d: x, a: Math.abs(x), part: k.volume ? x / k.volume : 0 };
    });
    if (base) for (const o of out) o.v -= base;
    return out;
  },
  createTooltipDataSource({ indicator: { result }, crosshair }) {
    const r = result[crosshair.dataIndex ?? result.length - 1];
    return { name: 'CVD', calcParamsText: '', features: [], legends: !r ? [] : r.d === undefined ? note(tr('лише на Binance')) : [signed(r.d, big), signed(r.part, x => (x * 100).toFixed(1) + '%')] };
  },
  draw(o) { const r = o.indicator.result; stand(o, 0.4, i => r[i]?.a, i => r[i].d >= 0); return false; },
});
// Відкритий інтерес — лінія, фандинг — стовпчики: зелені, коли платять лонги, червоні — коли шорти.
const FLAT = 0.0003; // до такої ставки стовпчики не на всю висоту: звичайні 0.01 % — це третина
let flow = null;
K.registerIndicator({
  name: 'TOI', shortName: 'OI', shouldFormatBigNumber: true, precision: 2, figures: [ln('v', '', 'd')],
  calc(d) {
    flow = cur.id ? interest(cur.id, cur.tf) : null;
    return flow ? perBar(d, cur.tf, flow).map(o => (o.f === undefined ? o : { ...o, a: Math.abs(o.f) })) : d.map(() => ({}));
  },
  createTooltipDataSource({ indicator: { result }, crosshair }) {
    const n = result.length - 1, i = crosshair.dataIndex ?? n, r = result[i], was = result[i - 1]?.v, rate = x => (x * 100).toFixed(4) + '%', out = [];
    if (!flow || flow.wait || flow.bad || !r) out.push(...note(!flow ? tr('лише ф’ючерси Binance і Bybit') : flow.wait ? '…' : tr('немає даних')));
    else {
      if (r.v === undefined) out.push(...note(chart.getDataList()[i]?.timestamp < oiFloor(cur.id) ? tr('лише за 30 днів') : '—'));
      else out.push({ title: '', value: { text: short(r.v), color: theme.d } }, ...(was && cur.tf.ms >= 3e5 ? [signed(r.v / was - 1, x => (x * 100).toFixed(x < 0.01 ? 2 : 1) + '%')] : []));
      if (r.f !== undefined) out.push({ ...signed(r.f, rate), title: { text: 'FR ', color: theme.muted } });
      if (i === n && flow.rate !== undefined) out.push({ ...signed(flow.rate, rate), title: { text: '→ ', color: theme.muted } }); // ставка найближчої виплати
    }
    return { name: 'OI', calcParamsText: '', features: [], legends: out };
  },
  draw(o) {
    const r = o.indicator.result, d = chart.getDataList(), { from, to } = chart.getVisibleRange(), first = d[Math.max(0, 2 * from - to)];
    if (first) seek(cur.id, cur.tf, first.timestamp); // з запасом на один екран ліворуч
    stand(o, 0.4, i => r[i]?.a, i => r[i].f >= 0, FLAT);
    return false;
  },
});

// Автофібоначчі: рівні найновіших сіток, які ще діють, і місця, де сходяться рівні різних таймфреймів. На шкалу цін не впливає.
const GRID_KEY = [0, 1, -0.27, 0.618, 0.5, 0.382, -0.18, -0.618, 0.236, 0.786, 0.86]; // чий підпис важливіший, коли тісно
export const MEET = '#c77700'; const MANY = 16; // колір збігу; коли рівнів більше, збігалося б усе підряд, тож беруться лише основні
const priceOf = (g, v) => g.to + (g.from - g.to) * v;
/** Ціна рівня: шести значущих цифр досить, а підпис коротший. */
export const levelPrice = v => num(v, Math.min(chart.getSymbol()?.pricePrecision ?? 2, Math.max(0, 5 - Math.floor(Math.log10(Math.abs(v) || 1)))));
/** Підписи на відстані gap один від одного, зрушені якнайменше. ys — бажані висоти за зростанням. */
function spread(ys, gap) {
  const heap = []; // купки впритул; sum — бажані висоти першого підпису з погляду кожного
  for (const y of ys) {
    heap.push({ n: 1, sum: y });
    for (let i = heap.length - 1; i && heap[i].sum / heap[i].n < heap[i - 1].sum / heap[i - 1].n + heap[i - 1].n * gap; i--) {
      const { n, sum } = heap.pop(), top = heap[i - 1];
      top.sum += sum - n * top.n * gap; top.n += n;
    }
  }
  return heap.flatMap(({ n, sum }) => Array.from({ length: n }, (_, i) => sum / n + i * gap));
}
const cuts = new WeakMap();
/** Останні 1000 свічок: збіги не мають залежати від того, скільки історії вже догорнули. Масив той самий, доки ряд не виріс. */
function recent(bars, shut) {
  const n = bars.length;
  if (n <= 1000) return { bars, shut };
  let c = cuts.get(bars);
  if (c?.n !== n) cuts.set(bars, c = { n, last: bars.slice(-1000) });
  c.last[999] = bars[n - 1];
  return { bars: c.last, shut: shut - n + 1000 };
}
/** Відрізок (xa ≤ xb), що може починатись далеко за лівим краєм: туди не малюємо, а штрих із кроком step лишається на місці. */
function far(ctx, xa, ya, xb, yb, step) {
  if (xb < -20) return;
  const cut = xa < -20 ? (-20 - xa) / (xb - xa) : 0, dx = (xb - xa) * cut, dy = (yb - ya) * cut;
  ctx.lineDashOffset = Math.hypot(dx, dy) % step;
  ctx.beginPath(); ctx.moveTo(xa + dx, ya + dy); ctx.lineTo(xb, yb); ctx.stroke();
  ctx.lineDashOffset = 0;
}
/** Свічки таймфрейму tf для сіток. Свій ряд графіка годиться, коли він достатньо довгий: деякі біржі спершу дають лише 300 свічок. */
function rowsOf(tf, list, closed) {
  const m = tf === cur.tf && list.length >= 1000 ? { bars: list, shut: closed } : history(cur.id, tf.id);
  return { ...recent(m.bars, m.shut), bad: !!m.bad };
}
/** Номер свічки графіка, на тіні якої стоїть ціна v — край d (1 — верх, −1 — низ) свічки таймфрейму tf, що почалась о t. */
function seat(list, t, tf, v, d) {
  const n = list.length, end = barEnd(t, tf);
  let at = Math.min(n - 1, Math.floor(indexAt(list, t, cur.tf.ms))), near = Infinity;
  if (end <= list[0].timestamp) return at; // ще не догорнуто
  for (let i = Math.max(0, at); i < n && list[i].timestamp < end; i++) { const far = Math.abs((d > 0 ? list[i].high : list[i].low) - v); if (far < near) { near = far; at = i; } }
  return at;
}
/** Сітки вибраних таймфреймів, а без вибору — таймфрейму графіка. off — приховано: на графіку її нема, але в списку вона є. */
function gridsNow(list, closed, most, o) {
  const grids = [], own = !o.src.length;
  let wait = false, bad = false;
  (own ? [cur.tf] : o.src.map(tfOf)).forEach((tf, i) => {
    const m = own ? { bars: list, shut: closed } : rowsOf(tf, list, closed), ts = k => m.bars[k].timestamp;
    if (!m.bars.length) { if (m.bad) bad = true; else wait = true; return; }
    liveGrids(m.bars, m.shut, most, END, o.dir).forEach((g, n) => {
      const key = [cur.id, tf.id, ts(g.a), ts(g.b)].join('|'), at = own ? {} : { a: seat(list, ts(g.a), tf, g.from, -g.d), b: seat(list, ts(g.b), tf, g.to, g.d) };
      grids.push({ ...g, ...at, tf, n, key, slot: slot(i, n, most), off: o.off.includes(key) });
    });
  });
  return { grids, late: wait, lost: bad };
}
/** Де сходяться рівні вибраних таймфреймів. wait — свічки ще в дорозі, bad — біржа їх не дала. */
function meeting(list, closed, most, o, lv) {
  const all = [], keys = lv.length > MANY ? levelsOf('full') : lv;
  let wait = false, bad = false;
  for (const id of o.tfs) {
    const tf = tfOf(id), { bars, shut, bad: no } = rowsOf(tf, list, closed);
    if (!bars.length) { if (no) bad = true; else wait = true; continue; }
    for (const g of liveGrids(bars, shut, most, END, o.dir)) for (const { v } of keys) { const p = priceOf(g, v); if (p > 0) all.push({ p, v, tf, from: bars[g.b].timestamp }); }
  }
  const zones = meets(all, o.gap / 100, o.min).map(z => ({ ...z, p: (z.lo + z.hi) / 2, from: Math.max(...z.of.map(x => x.from)), tfs: [...new Set(z.of.map(x => x.tf))].sort((a, b) => a.ms - b.ms) }));
  return { zones, wait, bad };
}
/** Найближче до ціни згори й знизу — для легенди: на екран воно може й не потрапити. */
function around(ps, color = (p, good) => tone(good)) {
  const now = chart.getDataList().at(-1)?.close, up = Math.min(...ps.filter(p => p > now)), dn = Math.max(...ps.filter(p => p <= now));
  return [['▲ ', up, false], ['▼ ', dn, true]].filter(([, p]) => Number.isFinite(p)).map(([text, p, good]) => ({ title: { text, color: color(p, good) }, value: { text: levelPrice(p), color: theme.muted } }));
}
/** Де стоять підписи індикаторів: хто малюється пізніше (порядок — zLevel), той обходить уже намальоване. */
const texts = {};
const textsOf = id => (chart.getIndicators({ id: 'i_' + id }).length ? texts[id] ?? [] : []);
K.registerIndicator({
  name: 'TGRID', zLevel: 1, shortName: 'Fib', figures: [],
  calc(list, { calcParams: [most, o] }) {
    const n = list.length;
    if (!n || !cur.tf) return [];
    const closed = barEnd(list[n - 1].timestamp, cur.tf) > Date.now() ? n - 1 : n, lv = shownLevels(o);
    return [{ lv, ...(o.show === 'meet' ? { grids: [] } : gridsNow(list, closed, most, o)), ...(o.show === 'grid' ? {} : meeting(list, closed, most, o, lv)) }];
  },
  createTooltipDataSource({ indicator: { result: [r], calcParams: [, o] } }) {
    const out = [], g = r?.grids.find(g => !g.off); // імпульс найновішої сітки: від 100 % до 0 %
    if (g) out.push({ title: { text: g.d > 0 ? '↑ ' : '↓ ', color: tone(g.d > 0) }, value: { text: `${levelPrice(g.from)} → ${levelPrice(g.to)}`, color: theme.muted } });
    else if (o.show !== 'meet') out.push(...note(r?.grids.length ? tr('приховано: {0}', r.grids.length) : r?.late ? '…' : r?.lost ? tr('немає даних') : tr('немає чинних сіток')));
    if (r?.zones && !(g && r.zones.length)) out.push(...(r.zones.length ? [...note(tr('Збіг')), ...around(r.zones.map(z => z.p))] : note(r.wait ? '…' : r.bad ? tr('немає даних') : tr('немає збігів'))));
    const tfs = o.show === 'meet' ? [] : o.src.map(id => tfOf(id).label);
    return { name: ['Fib', ...(tfs.length > 3 ? ['×' + tfs.length] : tfs)].join(' '), calcParamsText: '', features: [], legends: out };
  },
  draw({ ctx, indicator: { result: [r], calcParams: [, o] }, bounding: { width: w, height: h }, xAxis, yAxis }) {
    texts.GRID = [];
    if (!r) return true;
    const { lv, zones = [] } = r, grids = r.grids.filter(g => !g.off), list = chart.getDataList(), many = o.src.length > 1;
    const X = i => xAxis.convertToPixel(i), Y = v => yAxis.convertToPixel(v), LINE = 13, up = scale.inv ? -1 : 1, top = w < 560 ? 46 : 7; // на телефоні рядок цін угорі доходить до підписів
    ctx.save();
    ctx.lineWidth = 1; ctx.font = `11px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    // лівіше за екран лінія починається біля самого краю, а штрих (його крок 9) іде так, ніби тягнеться здалеку
    const size = text => ctx.measureText(text).width, color = (g, c) => ink(o.one ? o.cs[g.slot] : c), begin = g => { const x = Math.min(X(g.a), X(g.b)); return x < 0 ? x % 9 : x; };
    const all = [
      ...zones.map((z, i) => ({ k: -1, i, v: i, p: z.p, c: ink(MEET), x: Math.max(0, X(Math.round(indexAt(list, z.from, cur.tf.ms)))), y: Y(z.p), text: `${z.n > 3 ? '×' + z.n : z.tfs.map(t => t.label).join('+')} ${levelPrice(z.p)}`, brief: `×${z.n} ${levelPrice(z.p)}` })),
      ...grids.flatMap((g, k) => lv.map(({ v, c }, i) => { const p = priceOf(g, v); return { g, k, i, v, p, c: color(g, c), x: begin(g), y: Y(p), text: `${many ? g.tf.label : ''}${g.d > 0 ? '↑' : '↓'} ${v} ${levelPrice(p)}` }; })),
    ];
    const left = w - 4 - (o.tag ? Math.max(0, ...all.map(r => size(r.brief && (r.y < 0 || r.y > h) ? '▲ ' + r.brief : r.text))) : 0), rows = all.filter(r => r.x < left - 12); // коли графік прогорнуто назад, сітки ще може не бути
    // спершу видимі рівні, від найважливішого; далі по одному найближчому вгорі й унизу, стрілка — рівень за краєм екрана
    const rank = r => { const i = r.k < 0 ? r.i : GRID_KEY.indexOf(r.v); return (r.k < 0 ? -1e5 : r.g.n * 1e5 + r.k * 1000) + (i < 0 ? 100 + r.i : i); }, beyond = (l, mark, y) => l.slice(0, 1).map(r => { const off = r.y < 7 || r.y > h - 7; return { ...r, y, edge: true, off, text: off ? `${mark} ${r.brief ?? r.text}` : r.text }; });
    const want = !o.tag ? [] : [
      ...rows.filter(r => r.y >= top && r.y <= h - 7).sort((p, q) => rank(p) - rank(q)),
      ...beyond(rows.filter(r => r.y < top).sort((p, q) => q.y - p.y), '▲', 8), ...beyond(rows.filter(r => r.y > h - 7).sort((p, q) => p.y - q.y), '▼', h - 8),
    ];
    let put = [];
    for (const r of want) {
      const next = [...put, r].sort((p, q) => p.y - q.y || up * (q.p - p.p) || p.k - q.k), at = spread(next.map(p => p.y), LINE);
      if (at.every((y, i) => Math.abs(y - next[i].y) <= LINE + 2 && y >= (next[i].edge ? 7 : top) && y <= h - 7)) put = next.map((p, i) => ({ ...p, at: at[i] }));
    }
    const names = tagList(yAxis, h).filter(t => t.name); // High і Low стоять біля самої шкали, підпис рівня поступається їм місцем
    for (const p of put) p.left = Math.min(left, w - 4 - size(p.text)) - Math.max(0, ...names.filter(t => Math.abs(t.at - p.at) < 15).map(t => size(t.name) + 12));
    const line = r => {
      const p = put.find(p => p.k === r.k && p.v === r.v && !p.off), end = p?.left ?? left;
      ctx.strokeStyle = r.c; ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(Math.max(r.x, end - 12), r.y);
      ctx.lineTo(end - 3, p?.at ?? r.y); ctx.stroke();
    };
    ctx.setLineDash([]);
    for (const r of rows.filter(r => r.k < 0)) { // що більше таймфреймів зійшлось, то густіша смуга
      const { lo, hi, n } = zones[r.i], y = Math.min(Y(lo), Y(hi)), H = Math.max(4, Math.abs(Y(lo) - Y(hi)));
      ctx.fillStyle = rgba(ink(MEET), Math.min(0.42, 0.06 + 0.09 * n)); ctx.fillRect(r.x, (Y(lo) + Y(hi)) / 2 - H / 2, left - 3 - r.x, H);
      if (y < h && y + H > 0) line(r);
    }
    grids.forEach((g, k) => {
      const x = begin(g);
      if (x >= left - 12) return;
      if (o.goal) {
        const [y0, y1] = GOAL.map(v => Y(priceOf(g, v)));
        ctx.fillStyle = rgba(color(g, '#ab47bc'), 0.14); // ціль руху: між −0.18 і −0.27
        ctx.fillRect(x, Math.min(y0, y1), left - 3 - x, Math.abs(y1 - y0));
      }
      ctx.strokeStyle = color(g, '#787b86'); ctx.setLineDash([2, 3]);
      far(ctx, X(g.a), Y(g.from), X(g.b), Y(g.to), 5);
      ctx.setLineDash(g.n ? [5, 4] : []); // найновіша — суцільна
      rows.filter(r => r.k === k).forEach(line);
      ctx.setLineDash([]);
    });
    for (const p of put) {
      ctx.fillStyle = rgba(theme.bg, 0.8); ctx.fillRect(p.left - 2, p.at - 6.5, size(p.text) + 4, 13);
      ctx.fillStyle = p.c; ctx.fillText(p.text, p.left, p.at + 0.5); texts.GRID.push({ l: p.left, r: p.left + size(p.text), y: p.at, p: p.p });
    }
    ctx.restore();
    return true;
  },
});

// Зони корекції: рахує echo.js з усієї денної історії, тож на кожному таймфреймі вони ті самі; тут — де їх намалювати.
const DAY = tfOf('1D');
const AHEAD = 3; // стільки ще не пройдених зон малюємо, решта — лише в списку
function echoNow(list, o) {
  const { bars, shut, ready, bad } = history(cur.id, DAY.id, Infinity);
  if (!ready) return { wait: !bad, bad: !!bad };
  const g = echo(bars, shut, o.own[cur.id]), put = ({ i, v }, d) => ({ v, t: bars[i].timestamp, at: seat(list, bars[i].timestamp, DAY, v, d) });
  return !g ? {} : {
    own: g.own, next: g.next, a: put(g.a, 1), b: put(g.b, -1), zones: g.zones?.map(z => ({ ...z, of: z.of.map(({ i, r, p }) => ({ r, p, t: bars[i].timestamp })) })),
    was: g.was && { a: put(g.was.a, 1), b: put(g.was.b, -1), all: g.was.all.map(x => ({ ...put(x, 1), r: x.r, from: put(x.from, -1) })) },
  };
}
export const yearOf = t => new Date(t).getUTCFullYear();
/** Де закінчується назва символу, що стоїть над свічками. */
function titleEnd(ctx) {
  const { ticker, tf, ex } = chart.getSymbol() ?? {};
  ctx.save(); ctx.font = `600 14px ${FONT}`; const w = ctx.measureText(`${ticker} · ${tf} · ${ex}`).width; ctx.restore();
  return 12 + w;
}
K.registerIndicator({
  name: 'ECHO', zLevel: 2, shortName: '%', figures: [],
  calc: (list, { calcParams: [o] }) => (list.length && cur.tf ? [echoNow(list, o)] : []),
  createTooltipDataSource({ indicator: { result: [r], calcParams: [o] } }) {
    const z = r?.zones?.[r.next], own = r?.own ? note(tr('вручну')) : []; // поставлене рукою лишається й після перезапуску, тож нагадуємо
    return {
      name: '%', calcParamsText: '', features: [],
      legends: !r?.a ? note(!r || r.wait ? '…' : r.bad ? tr('немає даних') : tr('великого падіння нема')) : !r.was ? [...note(tr('нема з чим порівняти')), ...own] : [
        { title: { text: `${yearOf(r.was.b.t)} → `, color: theme.muted }, value: z ? { text: levelPrice(z.lo) + (z.hi > z.lo ? '–' + levelPrice(z.hi) : ''), color: ink(o.g) } : { text: tr('усі зони пройдено'), color: theme.muted } }, ...own,
        ...(chart.getSize(PANE, 'main').width >= 560 ? [{ title: { text: '↓ ', color: tone(false) }, value: { text: `${levelPrice(r.a.v)} → ${levelPrice(r.b.v)}`, color: theme.muted } }] : []),
      ],
    };
  },
  draw({ ctx, indicator: { result: [r], calcParams: [o] }, bounding: { width: w, height: h }, xAxis, yAxis }) {
    const own = texts.QUART = [];
    if (!r?.a) return true;
    const X = i => xAxis.convertToPixel(i), Y = v => yAxis.convertToPixel(v), LINE = 13, up = scale.inv ? -1 : 1, top = w < 560 ? 46 : 7;
    ctx.save(); ctx.font = `11px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    // підписи — стовпцем біля шкали, спільним з автофібоначчі: чужі стоять на місці; перші в черзі — рівні найближчої зони
    const fib = textsOf('GRID'), size = text => ctx.measureText(text).width, start = Math.max(0, X(r.b.at)), near = (r.zones ?? []).filter(z => !z.over).slice(0, AHEAD);
    const all = near.flatMap((z, n) => z.of.map(l => ({ ...l, c: n ? o.c : o.g, wide: n ? 1 : 1.5, x: start, y: Y(l.p), text: `${l.r.toFixed(3)} ${levelPrice(l.p)}` })));
    const right = w - 4, left = right - Math.max(0, ...(o.tag ? all.map(l => size(l.text)) : []), ...fib.map(t => t.r - t.l)), rows = all.filter(l => l.x < left - 12);
    const beyond = (l, mark, y) => l.slice(0, 1).map(r => { const off = r.y < 7 || r.y > h - 7; return { ...r, y, edge: true, off, text: off ? `${mark} ${w < 560 ? levelPrice(r.p) : r.text}` : r.text }; }); // на телефоні поруч назва символу
    const want = !o.tag ? [] : [...rows.filter(l => l.y >= top && l.y <= h - 7), ...beyond(rows.filter(l => l.y < top).sort((p, q) => q.y - p.y), '▲', 8), ...beyond(rows.filter(l => l.y > h - 7).sort((p, q) => p.y - q.y), '▼', h - 8)];
    /** Висоти підписів у стовпці: кожен — між тими самими чужими, між якими лежить його рівень. */
    const walls = [-Infinity, ...fib.map(t => t.y).sort((p, q) => p - q), Infinity], settle = list => walls.slice(1).flatMap((end, k) => {
      const ys = list.map(p => p.y).filter(y => y >= walls[k] && y < end), room = end - ys.length * LINE;
      return spread(ys, LINE).map((y, i) => Math.min(Math.max(y - i * LINE, walls[k] + LINE), room) + i * LINE);
    });
    const names = tagList(yAxis, h).filter(t => t.name).map(t => ({ l: w - size(t.name) - 12, r: w, y: t.at, h: 15 })), taken = [...fib.map(t => ({ ...t, h: 12 })), ...names, ...(w < 560 ? [{ l: 0, r: titleEnd(ctx), y: 15, h: 16 }] : [])], put = [], aside = []; // aside — не вмістились у стовпець: лівіше за чужий підпис
    let column = [];
    for (const r of want) {
      const next = [...column, r].sort((p, q) => p.y - q.y || up * (q.p - p.p)), at = settle(next);
      if (at.every((y, i) => Math.abs(y - next[i].y) <= LINE + 2 && y >= (next[i].edge ? 7 : top) && y <= h - 7 && fib.every(t => Math.abs(t.y - y) > LINE - 1))) column = next.map((p, i) => ({ ...p, at: at[i] }));
      else if (fib.length && r.y >= top) aside.push({ ...r, at: r.y });
    }
    for (const p of [...column, ...aside]) {
      const wide = size(p.text);
      let x = p.edge ? right - wide : Math.min(left, right - wide);
      for (let k = 0, hit; k < 5 && (hit = taken.find(t => Math.abs(t.y - p.at) < t.h && t.l - 6 < x + wide && t.r > x - 2)); k++) x = hit.l - 6 - wide;
      if (x < p.x + 12) continue;
      put.push({ ...p, left: x }); taken.push({ l: x, r: x + wide, y: p.at, h: 12 });
    }
    /** Доки тягнути лінію чи смугу між висотами y0 і y1: чужий підпис, що відступив від мітки на шкалі, лишається чистим. */
    const until = (y0, y1, x) => Math.min(x, ...fib.filter(t => t.y > Math.min(y0, y1) - 6 && t.y < Math.max(y0, y1) + 6).map(t => t.l)) - 3;
    near.forEach((z, n) => {
      const [y0, y1] = [Y(z.lo), Y(z.hi)], H = Math.max(n ? 0 : 4, Math.abs(y1 - y0)), end = Math.min(until(y0, y1, left), ...put.filter(p => !p.off && z.of.some(l => l.r === p.r)).map(p => p.left - 3)); // своїх підписів смуга теж не накриває
      ctx.fillStyle = rgba(ink(n ? o.c : o.g), n ? 0.1 : 0.24);
      if (end > start) ctx.fillRect(start, (y0 + y1) / 2 - H / 2, end - start, H);
    });
    ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.strokeStyle = ink(o.c);
    far(ctx, X(r.a.at), Y(r.a.v), X(r.b.at), Y(r.b.v), 5);
    // минуле падіння: його хід і рівень, на якому закінчилась кожна корекція
    const past = r.was ? [r.was.a, ...r.was.all.flatMap(x => [x.from, x]), r.was.b].map(p => ({ ...p, x: X(p.at), y: Y(p.v) })) : [];
    if (past.length && past[0].x < w && past.at(-1).x > 0) past.slice(1).forEach((p, i) => far(ctx, past[i].x, past[i].y, p.x, p.y, 5));
    ctx.setLineDash([]);
    for (const l of rows) {
      const p = put.find(p => p.r === l.r && !p.off), end = (p?.left ?? left) - 3, stop = until(l.y, l.y, end + 3);
      ctx.strokeStyle = ink(l.c); ctx.lineWidth = l.wide;
      ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(Math.max(l.x, Math.min(stop, end - 9)), l.y); if (stop === end) ctx.lineTo(end, Math.abs((p?.at ?? l.y) - l.y) > LINE + 2 ? l.y : p?.at ?? l.y); ctx.stroke(); // підпис, що стоїть аж під верхнім краєм, лінія не наздоганяє
    }
    for (const x of past) if (x.r) {
      const text = x.r.toFixed(3), wide = size(text), l = x.x - wide / 2, y = x.y - 10 * up;
      if (o.tag && l > 2 && l + wide < w - 2 && y >= (w < 560 ? 76 : 7) && y < h - 7 && !taken.some(t => Math.abs(t.y - y) < t.h && t.l - 4 < l + wide && t.r > l - 4)) { put.push({ text, c: o.c, left: l, at: y }); taken.push({ l, r: l + wide, y, h: 12 }); }
    }
    for (const p of put) {
      const wide = size(p.text);
      ctx.fillStyle = rgba(theme.bg, 0.8); ctx.fillRect(p.left - 2, p.at - 6.5, wide + 4, 13);
      ctx.fillStyle = ink(p.c); ctx.fillText(p.text, p.left, p.at + 0.5); own.push({ l: p.left, r: p.left + wide, y: p.at });
    }
    ctx.restore();
    return true;
  },
});
/** Вершина й низ падіння для ручок: номер свічки графіка й ціна. */
export const fallEnds = () => { const { a, b } = autoNow('QUART'); return a ? [a, b].map(({ at, v }) => ({ i: at, v })) : []; };
/** Кінці падіння, коли ручку k ведуть на свічку відкритого таймфрейму, що почалась о t; own — поставлені рукою дотепер. Вершина стає на найвищу ціну цієї свічки, низ — на найнижчу. */
export function fallTo(k, t, own) {
  const { bars } = history(cur.id, DAY.id, Infinity), now = autoNow('QUART'), end = barEnd(t, cur.tf);
  let day = null;
  for (const b of bars) if (b.timestamp < end && barEnd(b.timestamp, DAY) > t && (!day || (k ? b.low < day.low : b.high > day.high))) day = b;
  return day && now.a ? moved(bars, k, day.timestamp, now.a.t, now.own ? own?.b?.t : undefined) : null;
}
/** Таймфрейм, на якому рух від часу t видно цілим: відкритий, а коли свічок на ньому забагато чи замало — денний або тижневий. */
export function roomFor(t) {
  const most = 0.7 * (chart.getSize(PANE, 'main').width - room) / 1.5, bars = tf => (Date.now() - t) / tf.ms;
  return (bars(cur.tf) >= 15 && bars(cur.tf) <= most ? cur.tf : bars(DAY) <= most ? DAY : tfOf('1W')).id;
}

// Трендові: рахуються з повної денної (і годинної) історії, а не зі свічок на екрані, тож на кожному таймфреймі ті самі.
const monthsAgo = n => { const d = new Date(); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, d.getUTCDate()); };
let known = { key: '' };
function trends(price, o) {
  const D = history(cur.id, '1D', Infinity), H = o.level === 'M' ? null : history(cur.id, '1h', 2400);
  if (!D.ready || (H && !H.ready)) return { lines: [], wait: !D.bad && !H?.bad, bad: D.bad || !!H?.bad };
  const from = o.back ? monthsAgo(o.back) : 0, key = [cur.id, from, o.old, D.shut, D.bars[0].timestamp, D.bars.at(-1).timestamp, H?.bars.at(-1).timestamp].join();
  if (known.key !== key) {
    // лінію ведемо до свічки, що триває, а точки беремо лише із закритих
    const of = m => { const all = m.bars.slice(0, m.shut); return { bars: from ? all.filter(k => k.timestamp >= from) : all, run: m.bars.length - m.shut, at: m.bars.at(-1).timestamp }; }, d = of(D), now = d.bars.length - 1 + d.run;
    const at = m => ({ src: m.bars, at: m.at }), big = d.bars.length > 1 ? trendLines(d.bars, now, month, { old: o.old }) : { lines: [], tails: [] }, h = H && of(H);
    known = { key, big: big.lines.map(l => ({ ...l, ...at(d), step: 864e5 })), fine: h?.bars.length > 1 ? finer(d.bars, big.tails, h.bars, h.bars.length - 1 + h.run).map(l => ({ ...l, ...at(h), step: 36e5, fine: true })) : [] };
  }
  // лінія минулого циклу — понад ліміт: вона далеко, але саме до неї ціна повертається роками
  const own = all => { const l = all.filter(x => !o.dir || x.d === o.dir), old = nearest(l.filter(x => x.old), price, 1); return [...nearest(l.filter(x => !old.includes(x)), price, o.n), ...old]; };
  return { lines: [...(o.level === 'D' ? [] : own(known.big)), ...(H ? own(known.fine) : [])] };
}
/** Висота ціни без округлення: похила лінія з цілих пікселів вийшла б сходинками. */
const exact = (yAxis, h) => { const range = yAxis.getRange(); return v => { const q = (yAxis.valueToRealValue(v, { range }) - range.realFrom) / range.realRange; return (yAxis.reverse ? q : 1 - q) * h; }; };
const trendColor = (l, o) => ink(l.d > 0 ? o.up : o.dn);
K.registerIndicator({
  name: 'TREND', zLevel: 2, shortName: 'Trend', figures: [],
  calc: (list, { calcParams: [o] }) => (list.length && cur.tf ? [trends(list.at(-1).close, o)] : []),
  createTooltipDataSource: ({ indicator: { result: [r] } }) => ({
    name: 'Trend', calcParamsText: '', features: [],
    legends: r?.lines.length ? around(r.lines.map(l => l.now)) : note(!r || r.wait ? '…' : r.bad ? tr('немає даних') : tr('немає ліній')),
  }),
  draw({ ctx, indicator: { result: [r], calcParams: [o] }, bounding: { width: w, height: h }, xAxis, yAxis }) {
    const list = chart.getDataList(), { bar } = chart.getBarSpace(), ms = cur.tf?.ms;
    if (!r?.lines.length || !list.length) return true;
    const x0 = xAxis.convertToPixel(0), X = i => x0 + i * bar, right = (w - x0) / bar + 1, Y = exact(yAxis, h);
    ctx.save(); ctx.lineJoin = 'round';
    for (const l of r.lines) {
      // день усередині тижневої чи місячної свічки: її середина стоїть на тіні, тож і час рахуємо від середини
      const [half, mid] = ms > l.step ? [0.5, l.step / 2] : [0, 0], place = t => indexAt(list, t + mid, ms) - half;
      const [a, b] = [l.a, l.b].map(i => place(l.src[i].timestamp)), from = Math.max(a, -x0 / bar - 1), step = 12 / bar;
      if (from >= right) continue;
      const at = [from, ...(b > from && b < right ? [b] : []), right];
      for (let i = (Math.floor(from / step) + 1) * step; i < right; i += step) at.push(i);
      ctx.strokeStyle = ctx.fillStyle = trendColor(l, o); ctx.lineWidth = o.w; ctx.globalAlpha = l.fine ? 0.75 : 1;
      ctx.setLineDash(l.old ? [6, 4] : l.fine ? [2, 3] : []);
      ctx.beginPath();
      let pen = false; // на логарифмічній шкалі лінія вигинається: правило діє для звичайних цін
      for (const i of at.sort((p, q) => p - q)) {
        const v = priceAt(l, indexAt(l.src, timeAt(list, i + half, ms) - mid, l.step)), y = v > 0 ? Y(v) : NaN;
        if (!Number.isFinite(y)) pen = false; else if (pen) ctx.lineTo(X(i), y); else { ctx.moveTo(X(i), y); pen = true; }
      }
      ctx.stroke();
      const now = place(l.at), y = Y(l.now); // ціна на шкалі — та, де лінія стоїть над теперішньою свічкою, а не де вона виходить за край
      if (o.tag && now < right && l.now > 0) { ctx.lineWidth = 1; ctx.setLineDash([1, 3]); ctx.beginPath(); ctx.moveTo(X(now), y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.setLineDash([]);
      for (const [i, v] of [[a, l.from], [b, l.to], [now, l.now]]) { ctx.beginPath(); ctx.arc(X(i), Y(v), 1.5 + o.w, 0, 7); ctx.fill(); }
    }
    ctx.restore();
    return true;
  },
});

// Хвилі Елліотта: рахунок робить wave.js з останньої тисячі свічок вибраного таймфрейму, тут — лише де його намалювати.
const counted = new WeakMap();
function wavesNow(list, closed, o) {
  const tf = o.src ? tfOf(o.src) : cur.tf, { bars, shut, bad } = rowsOf(tf, list, closed);
  if (!bars.length) return { ws: [], wait: !bad, bad };
  const live = bars[shut], key = [shut, bars[0].timestamp, bars[shut - 1]?.close, live?.high, live?.low, live?.close >= live?.open].join();
  let got = counted.get(bars);
  if (got?.key !== key) {
    const from = anchor(bars, tf.ms);
    let ws = count(bars, shut, from);
    // свічка, що триває, міняє рахунок, лише коли вийшла за початок хвилі або далі за її край
    if (live && ws.some(({ now: { t, d, p, end } }) => (d > 0 ? live.low < p || (t && live.high > end) : live.high > p || (t && live.low < end)))) ws = count(bars, shut + 1, from);
    counted.set(bars, got = { key, ws });
  }
  const put = m => ({ ...m, at: seat(list, bars[m.i].timestamp, tf, m.p, m.d) });
  return { raw: got.ws, ws: got.ws.map(({ start, marks, now: { t, i, d, tip, end, goal, stop } }, deg) => ({ deg, t, goal, stop, off: o.off.includes(String(deg)), pts: [start, ...marks, ...(t && tip >= 0 ? [{ t, i: tip, d, p: end, open: true }] : [])].map(put) })) };
}
/** Ступені, які видно: приховані й ті, чиї хвилі на екрані вужчі за підпис, не малюємо. */
const wavesSeen = r => { const { bar } = chart.getBarSpace(); return (r?.ws ?? []).filter(({ off, pts }) => !off && (pts.at(-1).at - pts[0].at) * bar >= 10 * (pts.length - 1)); };
/** Можливе продовження — від наймолодшого видимого ступеня, в якого вже є чим міряти наступні хвилі. */
function nextNow(r, o) {
  if (r && o.next) for (const { deg } of wavesSeen(r).reverse()) { const n = ahead(r.raw, deg); if (n.path.length) return { deg, ...n }; }
  return null;
}
/** Остання хвиля ступеня: зі знаком питання, коли вона ще триває. */
export const waveName = ({ t, deg, pts }) => (t ? label(t, deg) + '?' : label(pts.at(-1).t, deg));
K.registerIndicator({
  name: 'WAVE', zLevel: 3, shortName: 'Elliott', figures: [],
  calc(list, { calcParams: [o] }) {
    const n = list.length;
    return n && cur.tf ? [wavesNow(list, barEnd(list[n - 1].timestamp, cur.tf) > Date.now() ? n - 1 : n, o)] : [];
  },
  createTooltipDataSource({ indicator: { result: [r], calcParams: [o] } }) {
    const on = r?.ws.filter(w => !w.off) ?? [];
    return {
      name: o.src ? `Elliott ${tfOf(o.src).label}` : 'Elliott', calcParamsText: '', features: [],
      legends: on.length ? on.map(w => ({ title: '', value: { text: waveName(w), color: ink(o.cs[w.deg]) } })) : note(r?.ws.length ? tr('приховано: {0}', r.ws.length) : !r || r.wait ? '…' : r.bad ? tr('немає даних') : tr('немає рахунку')),
    };
  },
  draw({ ctx, indicator: { result: [r], calcParams: [o] }, bounding: { width: w, height: h }, xAxis, yAxis }) {
    const X = i => xAxis.convertToPixel(i), Y = v => yAxis.convertToPixel(v), all = wavesSeen(r), own = texts.WAVE = [], put = ['GRID', 'QUART'].flatMap(textsOf);
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (o.line) for (const { deg, pts } of all) {
      ctx.strokeStyle = ink(o.cs[deg]); ctx.lineWidth = deg ? 1 : 1.5;
      pts.slice(1).forEach((b, k) => { ctx.setLineDash(b.open ? [4, 4] : []); far(ctx, X(pts[k].at), Y(pts[k].p), X(b.at), Y(b.p), 8); });
    }
    const next = nextNow(r, o), list = chart.getDataList(), last = list.length - 1, sideOf = d => (d > 0 !== scale.inv ? -1 : 1);
    // скільки триватиме хвиля, ніщо не каже: повороти стоять через рівні проміжки праворуч від ціни, а не на своєму часі
    const steps = [], roof = w < 300 ? 92 : w < 560 ? 80 : 40; // вище на телефоні стоїть рядок цін
    for (const z of next?.path ?? []) {
      const y = Y(z.p), off = y < 8 || y > h - 8;
      steps.push({ ...z, x: X(last) + STEP * (steps.length + 1), y: off ? (y < 8 ? roof : h - 34) : y, off });
      if (off) break; // далі за краєм шлях уже нічого не каже
    }
    if (next) {
      ctx.strokeStyle = ctx.fillStyle = ink(o.cs[next.deg]); ctx.lineWidth = 1.5; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(X(last), Y(list[last].close)); for (const { x, y } of steps) ctx.lineTo(x, y); ctx.stroke();
      ctx.setLineDash([]);
      for (const { x, y, p, to, off } of steps) {
        ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill();
        if (to && !off) { ctx.globalAlpha = 0.18; ctx.fillRect(x - 9, Math.min(Y(p), Y(to)), 18, Math.abs(Y(p) - Y(to))); ctx.globalAlpha = 1; } // до наступної звичної цілі
      }
    }
    ctx.setLineDash([]); ctx.strokeStyle = rgba(theme.bg, 0.85); ctx.lineWidth = 3; ctx.font = `11px ${FONT}`;
    for (const t of tagList(yAxis, h)) if (t.name) put.push({ l: w - ctx.measureText(t.name).width - 12, r: w, y: t.at, tag: true }); // мітки біля шкали малюються зверху, підписи їх обходять
    /** Підпис над верхом чи під низом; де вже щось стоїть — далі від нього. false — місця не знайшлось. */
    const write = (text, x, y, side) => {
      const half = ctx.measureText(text).width / 2 + 1;
      if (x < -half || x > w + half) return true;
      for (let k = 0; k < 5 && y > -9 && y < h + 9; k++, y += side * 14) {
        if ([...put, ...own].some(p => p.l < x + half && p.r > x - half && Math.abs(p.y - y) < (p.tag ? 16 : 13))) continue;
        ctx.strokeText(text, x, y); ctx.fillText(text, x, y); own.push({ l: x - half, r: x + half, y });
        return true;
      }
      return false;
    };
    for (const { deg, pts } of all) {
      ctx.font = `700 ${13 - deg}px ${FONT}`; ctx.fillStyle = ink(o.cs[deg]);
      for (const m of pts.slice(1)) { const side = sideOf(m.d); write(label(m.t, deg) + (m.open ? '?' : ''), X(m.at), Y(m.p) + side * 11, side); }
    }
    for (const { t, d, p, x, y, off } of steps) {
      const up = sideOf(d), side = (up < 0 ? y < roof : y > h - 34) ? -up : up, price = levelPrice(p); // біля краю підпис — з другого боку
      ctx.fillStyle = ink(o.cs[next.deg]); ctx.font = `700 ${13 - next.deg}px ${FONT}`; write(label(t, next.deg), x, y + side * 11, side);
      ctx.font = `11px ${FONT}`; const text = off ? `${up < 0 ? '▲' : '▼'} ${price}` : price, at = Math.min(x, w - ctx.measureText(text).width / 2 - 3);
      if (!write(text, at, y + side * 24, side)) write(text, at, y - side * 12, -side);
    }
    ctx.restore();
    return true;
  },
});
// Зони дисбалансу: межі й долю кожної рахує zone.js із закритих свічок вибраних таймфреймів, тут — найближчі до ціни і де їх намалювати.
const based = new WeakMap();
function zonesNow(list, closed, o) {
  const out = [], price = list.at(-1).close;
  let wait = false, bad = false;
  for (const tf of o.src.length ? o.src.map(tfOf) : [cur.tf]) {
    const { bars, shut, bad: no } = rowsOf(tf, list, closed);
    if (!bars.length) { if (no) bad = true; else wait = true; continue; }
    const key = [shut, bars[0].timestamp, bars[shut - 1]?.close].join();
    let got = based.get(bars);
    if (got?.key !== key) based.set(bars, got = { key, all: findZones(bars, shut, tf.ms < 864e5 ? 2 : 1) }); // короткого виходу за межу мало: менше ніж на дні — два закриття поспіль
    for (const z of nearZones(liveZones(got.all, bars[shut]).filter(z => o.old || !z.used), price, o.n)) out.push({ ...z, tf, from: bars[z.a].timestamp, to: bars[z.i].timestamp });
  }
  return { zones: out, wait, bad };
}
const zoneColor = (z, o) => ink(z.s > 0 ? o.up : o.dn);
K.registerIndicator({
  name: 'ZONES', zLevel: 4, shortName: 'Zones', figures: [],
  calc(list, { calcParams: [o] }) {
    const n = list.length;
    return n && cur.tf ? [zonesNow(list, barEnd(list[n - 1].timestamp, cur.tf) > Date.now() ? n - 1 : n, o)] : [];
  },
  createTooltipDataSource: ({ indicator: { result: [r], calcParams: [o] } }) => ({
    name: ['Zones', ...(o.src.length > 3 ? ['×' + o.src.length] : o.src.map(id => tfOf(id).label))].join(' '), calcParamsText: '', features: [],
    legends: r?.zones.length ? around(r.zones.map(z => z.near), p => zoneColor(r.zones.find(z => z.near === p), o)) : note(!r || r.wait ? '…' : r.bad ? tr('немає даних') : tr('немає зон')),
  }),
  draw({ ctx, indicator: { result: [r], calcParams: [o] }, bounding: { width: w, height: h }, xAxis, yAxis }) {
    const list = chart.getDataList(), { bar } = chart.getBarSpace(), own = texts.ZONE = [];
    if (!r?.zones.length || !list.length) return true;
    const x0 = xAxis.convertToPixel(0) - bar / 2, X = t => x0 + indexAt(list, t, cur.tf.ms) * bar, Y = v => yAxis.convertToPixel(v);
    ctx.save(); ctx.lineWidth = 1; ctx.font = `11px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    // підпис — праворуч, лівіше за рівні автофібоначчі й мітки біля шкали
    const grid = chart.getIndicators({ id: 'i_GRID' })[0]?.calcParams[1], names = tagList(yAxis, h).filter(t => t.name).map(t => ({ y: t.at, w: ctx.measureText(t.name).width + 12 })), column = w - 4 - (grid?.tag ? gridRoom(grid) - 12 : 0);
    const put = [...textsOf('WAVE'), ...textsOf('QUART'), ...textsOf('GRID').filter(p => p.l < column)]; // рівень, що відступив від мітки на шкалі, стоїть уже в стовпці зон
    const seen = r.zones.map(z => ({ z, c: zoneColor(z, o), x: Math.max(-2, X(z.from)), y: Y(z.near), far: Y(z.far) })).filter(p => p.x < w && Math.max(p.y, p.far) > 0 && Math.min(p.y, p.far) < h);
    for (const { z, c, x, y, far } of seen) {
      const top = Math.min(y, far), H = Math.max(2, Math.abs(y - far)), end = X(z.to);
      ctx.fillStyle = rgba(c, z.used ? 0.04 : 0.08); ctx.fillRect(x, top, w - x, H);
      if (end > x) { ctx.fillStyle = rgba(c, z.used ? 0.08 : 0.16); ctx.fillRect(x, top, end - x, H); } // сама пауза — густіша
      ctx.strokeStyle = c; ctx.setLineDash(z.used ? [5, 4] : []);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.setLineDash([]); ctx.strokeStyle = rgba(theme.bg, 0.85); ctx.lineWidth = 3;
    /** Правий край підпису в рядку at: лівіше за все, що там уже стоїть. */
    const free = (at, size) => {
      let x = column - (grid?.tag ? 0 : Math.max(0, ...names.filter(t => Math.abs(t.y - at) < 15).map(t => t.w)));
      for (let k = 0, hit; k < 6 && (hit = put.find(p => Math.abs(p.y - at) < 12 && p.l - 6 < x && x - size - 6 < p.r)); k++) x = hit.l - 8;
      return x;
    };
    for (const { z, c, y, far } of seen) {
      // з боку зони, під самою межею, а де тісно — по другий бік чи рядком далі (нема й там — без підпису); стрілка — межа за краєм екрана
      const text = `${y < 0 ? '▲ ' : y > h ? '▼ ' : ''}${z.tf.label} ${levelPrice(z.near)}`, size = ctx.measureText(text).width;
      const at = [9, -9, 22, -22, 35, -35].map(d => Math.min(h - 20, Math.max(w < 560 ? 46 : 7, y + (far > y ? d : -d)))).find(q => free(q, size) - size > 2);
      if (at === undefined) continue;
      const x = free(at, size);
      ctx.strokeText(text, x, at); ctx.fillStyle = c; ctx.fillText(text, x, at); own.push({ l: x - size, r: x, y: at }); put.push(own.at(-1));
    }
    ctx.restore();
    return true;
  },
});
// Технічні фігури й діапазон Вайкофа: шукають їх figure.js і range.js серед останньої тисячі закритих свічок таймфрейму, тут — що показати й де намалювати.
const figured = { id: null, of: new Map() }; // останній рахунок кожного таймфрейму: поки свічки в дорозі, список тримається на ньому, а не стрибає під пальцем
const RUN = 30; // стільки свічок до кульмінації видно, коли діапазон вибрано в списку: рух, який на ній закінчився
/** Фігури таймфрейму tf, які ще діють, і його діапазон: ціни й номери свічок того самого ряду bars. */
function figuresOf(tf, list, closed, enough = () => false) {
  if (figured.id !== cur.id) { figured.id = cur.id; figured.of.clear(); }
  const { bars, shut, bad } = rowsOf(tf, list, closed), none = !bars.length, end = bars[shut - 1], key = none ? '' : [shut, bars[0].timestamp, end?.close, end?.volume].join(), got = figured.of.get(tf.id); // обсяг щойно закритої свічки приходить пізніше за її ціну
  if (key && got?.key === key) return got;
  if (none || enough()) return { all: [], bars, ...got, wait: !none || !bad, bad: none && bad };
  const all = liveFigures(findFigures(bars, shut)).map(f => ({ ...f, tf, score: grade(f), key: [cur.id, tf.id, bars[f.born].timestamp, f.kind].join('|'), now: shut - (shut === bars.length), t: bars[f.s].timestamp, broke: bars[f.at]?.timestamp }));
  const w = rangeNow(findRanges(bars, shut)), range = w && { ...w, tf, key: [cur.id, tf.id, bars[w.s].timestamp, 'wyckoff'].join('|'), t: bars[Math.max(0, w.s - RUN)].timestamp, stop: w.away || w.phase === 'B' ? 0 : w.phase === 'C' ? bars[w.pin][w.d < 0 ? 'low' : 'high'] : w.d < 0 ? w.high : w.low };
  const now = { key, all, range, bars: bars.slice() }; // ряд графіка змінюється на місці, а номери свічок мають лишитись тими самими
  figured.of.set(tf.id, now);
  return now;
}
/** Що намалювати: вибране в списку, а без вибору — найчіткіші фігури й діапазон. rest — скільки ще чинних фігур не показано. */
function figuresNow(list, closed, o) {
  const { all, range, bars, wait, bad } = figuresOf(cur.tf, list, closed), many = pickFigures(all, bars.length, 40, true), one = many.find(f => f.key === o.only), alone = o.wy && range?.key === o.only, figs = alone ? [] : one ? [one] : pickFigures(many, bars.length, o.n).sort((a, b) => b.score - a.score);
  // ряд графіка буває довший або коротший за той, де шукали: номери зсунуто
  return { figs, range: o.wy && !one ? range : undefined, off: bars.length ? Math.round(indexAt(list, bars.at(-1).timestamp, cur.tf.ms)) - bars.length + 1 : 0, bars, rest: one || alone ? 0 : many.length - figs.length, wait, bad };
}
/** Головна з намальованих: найчіткіша з тих, що зараз на екрані. Її назва стоїть у легенді, а рівні — на шкалі. */
function mainFigure(r) {
  const [a, b] = onScreen();
  return r?.figs.find(f => f.s + r.off <= b && !(f.at + r.off < a)) ?? r?.figs[0]; // непробита тягнеться до ціни
}
const figureSide = f => f.d ?? f.way, figureColor = (f, o) => ink([o.dn, o.mid, o.up][figureSide(f) + 1]);
export const figureName = f => `${figureSide(f) ? (figureSide(f) > 0 ? '↑ ' : '↓ ') : ''}${FIGURES[f.kind]}`;
/** Рівні фігури зараз: до пробою — де він буде і де фігура зламається, після — ціль і злам. */
export function figureLevels(f) {
  if (f.state === 'out') return [...(f.goal ? [[tr('ціль'), f.goal]] : []), [tr('злам'), f.stop]];
  return [[f.one && f.way < 0 ? tr('злам') : tr('пробій'), lineAt(f.top, f.now)], [f.one && f.way > 0 ? tr('злам') : tr('пробій'), lineAt(f.low, f.now)]];
}
export const rangeName = f => (f.away ? tr('Вайкоф · ціна за краєм') : tr('Вайкоф · фаза {0}', f.phase));
/** Рівні діапазону зараз. Між межами — вони самі; після проколу — протилежна межа і злам за дном проколу; після виходу — ціль і злам на межі, за яку не можна вернутись. */
export function rangeLevels(f) {
  const top = [tr('верх'), f.high], low = [tr('низ'), f.low];
  return !f.stop ? [top, low] : [f.phase === 'D' ? [tr('ціль'), f.goal] : f.d < 0 ? top : low, [tr('злам'), f.stop]];
}
/** Свічки, з яких складено діапазон: номер, з якого боку підпис і сам підпис. */
const rangeMarks = f => [[f.s, f.d, f.d < 0 ? 'SC' : 'BC'], [f.ar, -f.d, 'AR'], [f.st, f.d, 'ST'], ...(f.pin === undefined ? [] : [[f.pin, f.d, f.d < 0 ? 'Spring' : 'UT']])];
/** Рівні того, що на графіку головне: фігури, а без фігур — діапазону. */
const levelsNow = (r, o, main = mainFigure(r)) => (main ? figureLevels(main).map(l => [...l, figureColor(main, o)]) : r?.range ? rangeLevels(r.range).map(l => [...l, ink(o.mid)]) : []);
/** Фігури й діапазони символу на таймфреймах ids і на своєму — для списку. Щоб екран не завмирав, за один раз рахуємо не довше ніж кадр-два, решту — наступного. */
export function figuresOn(ids) {
  const list = chart.getDataList(), n = list.length, out = [], ranges = [], t0 = performance.now();
  if (!n || !cur.tf) return { figs: out, ranges, wait: true };
  const closed = barEnd(list[n - 1].timestamp, cur.tf) > Date.now() ? n - 1 : n;
  let wait = false, done = 0;
  for (const tf of [...new Set([cur.tf, ...ids.map(tfOf)])]) {
    const r = figuresOf(tf, list, closed, () => done++ > 0 && performance.now() - t0 > 30);
    if (r.wait) wait = true;
    out.push(...pickFigures(r.all, r.bars.length, 40, true));
    if (r.range) ranges.push(r.range);
  }
  return { figs: out.sort((a, b) => b.score - a.score || b.tf.ms - a.tf.ms), ranges: ranges.sort((a, b) => b.tf.ms - a.tf.ms), wait };
}
/** Показати фігуру f цілком: від її початку до останньої свічки. edge — де на сторінці закінчується віконце: стоїть воно ліворуч, то фігура стає за ним. */
export function lookAt(f, edge = 0) {
  const list = chart.getDataList(), n = list.length - indexAt(list, f.t, cur.tf.ms) + 2, all = chart.getSize(PANE, 'main').width, w = all - room;
  const under = edge - chart.getDom().getBoundingClientRect().left - (window.frameElement?.getBoundingClientRect().left ?? 0), aside = under > 0 && under < 0.6 * all, free = aside ? w - under - 8 : 0.7 * w;
  const bar = Math.max(LIMIT.min, Math.min(2 * BAR, free / n)); // тонших свічок бібліотека не малює
  chart.setBarSpace(bar); chart.scrollToRealTime();
  if (aside && n * bar > free) chart.scrollByDistance(Math.min(room - 8, n * bar - free)); // дуже довга займає й порожнє місце біля шкали
  autoScale();
  return aside;
}
/** Рядок у легенді: головна фігура, скільки ще, і діапазон. На телефоні обидві назви в рядок не вміщаються, а діапазон підписано й на самому графіку. */
function figureLegend(r, o) {
  const main = mainFigure(r), more = main && r.figs.length + r.rest - 1, range = r?.range && (!main || chart.getSize(PANE, 'main').width > 560);
  if (!main && !range) return [[!r || r.wait ? '…' : r.bad ? tr('немає даних') : tr('немає фігур'), theme.muted]];
  return [main && [figureName(main), figureColor(main, o)], more && [tr('і ще {0}', more), theme.muted], range && [rangeName(r.range), ink(o.mid)]].filter(Boolean);
}
K.registerIndicator({
  name: 'FIGURES', zLevel: 5, shortName: 'Pattern', figures: [],
  calc(list, { calcParams: [o] }) {
    const n = list.length;
    return n && cur.tf ? [figuresNow(list, barEnd(list[n - 1].timestamp, cur.tf) > Date.now() ? n - 1 : n, o)] : [];
  },
  createTooltipDataSource: ({ indicator: { result: [r], calcParams: [o] } }) => ({ name: 'Pattern', calcParamsText: '', features: [], legends: figureLegend(r, o).map(([text, color]) => ({ title: '', value: { text, color } })) }),
  draw({ ctx, indicator: { result: [r], calcParams: [o] }, bounding: { width: w, height: h }, xAxis, yAxis }) {
    const list = chart.getDataList(), { bar } = chart.getBarSpace(), box = r?.range;
    if (!(r?.figs.length || box) || !list.length) return true;
    const x0 = xAxis.convertToPixel(0), X = i => x0 + (i + r.off) * bar, Y = exact(yAxis, h), own = texts.FIGURE = [], put = ['GRID', 'QUART', 'WAVE', 'ZONE'].flatMap(textsOf), last = list.length - 1 - r.off, main = mainFigure(r);
    const hue = ink(o.mid), left = box && X(box.s), right = box && X(last + 28 / bar), top = box && Y(box.high), low = box && Y(box.low);
    ctx.save(); ctx.lineJoin = 'round';
    if (box) { // діапазон — тло для фігур: слабка заливка й дві межі
      ctx.fillStyle = ctx.strokeStyle = hue; ctx.globalAlpha = 0.07; ctx.fillRect(left, Math.min(top, low), right - left, Math.abs(low - top)); ctx.globalAlpha = 1; ctx.lineWidth = main ? 1 : 1.5; ctx.setLineDash([]);
      for (const y of [top, low]) { ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke(); }
      if (!main && o.tag && box.stop) { ctx.lineWidth = 1; ctx.setLineDash([2, 3]); for (const [, v] of rangeLevels(box)) { const y = Y(v); ctx.beginPath(); ctx.moveTo(Math.max(0, X(box.phase === 'D' ? box.at : box.pin)), y); ctx.lineTo(w, y); ctx.stroke(); } ctx.setLineDash([]); }
    }
    /** Точки лінії від свічки a до b: на логарифмічній шкалі вона вигинається. */
    const along = (l, a, b) => { const n = scale.log ? Math.max(1, Math.ceil((b - a) * bar / 12)) : 1; return Array.from({ length: n + 1 }, (_, k) => { const i = a + (b - a) * k / n; return [X(i), Y(Math.max(lineAt(l, i), 1e-12))]; }); };
    const trace = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
    for (const f of r.figs) {
      const width = f === main ? 1.5 : 1, c = figureColor(f, o), at = p => [X(p.i), Y(p.d > 0 ? r.bars[p.i].high : r.bars[p.i].low)], { top, low } = f;
      // до пробою межі йдуть трохи далі за ціну, але не за точку, де сходяться
      const apex = low.m > top.m ? (top.p - top.m * top.a - low.p + low.m * low.a) / (low.m - top.m) : Infinity, end = f.state === 'out' ? f.at : Math.min(apex, last + 28 / bar);
      if (X(end) < -20) continue;
      ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = width; ctx.setLineDash([]);
      if (f.two || f.foot !== undefined) { // простір між межами
        ctx.globalAlpha = 0.08; trace([...along(top, Math.max(f.s, top.a), end), ...along(low, Math.max(f.s, low.a), end).reverse()]); ctx.fill(); ctx.globalAlpha = 1;
        for (const l of [top, low]) { trace(along(l, l.a, end)); ctx.stroke(); }
      } else {
        const neck = f.way > 0 ? top : low, from = f.kind.startsWith('cup') ? f.s : f.pts[1].i; // рівень, який треба пробити
        trace(along(neck, from, end)); ctx.stroke();
      }
      if (f.foot !== undefined) { ctx.globalAlpha = 0.45; ctx.lineWidth = 3; trace([at(f.pts[0]), [X(f.s), Y(f.way > 0 ? r.bars[f.s].high : r.bars[f.s].low)]]); ctx.stroke(); ctx.globalAlpha = 1; } // древко
      else if (f.kind.startsWith('cup')) { // кругле дно
        const [[xa, ya], [xb, yb], [xc, yc]] = f.pts.map(at), k = 0.55;
        ctx.beginPath(); ctx.moveTo(xa, ya); ctx.bezierCurveTo(xa, ya + (yb - ya) * k, xb - (xb - xa) * k, yb, xb, yb); ctx.bezierCurveTo(xb + (xc - xb) * k, yb, xc, yc + (yb - yc) * k, xc, yc); ctx.stroke();
      } else if (!f.two) { // вершини й западини розвороту
        const { way } = f, a = f.pts[0]; ctx.setLineDash([4, 3]);
        trace([[X(a.i), Y(lineAt(way > 0 ? top : low, a.i))], ...f.pts.slice(1).map(at), ...(f.state === 'out' ? [[X(f.at), Y(f.level)]] : [])]); ctx.stroke(); ctx.setLineDash([]);
      }
      for (const p of f.pts) if (!p.soft) { const [x, y] = at(p); ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill(); }
      if (f.state === 'out') { // трикутник — де ціна вийшла
        const x = X(f.at), up = f.d > 0 !== scale.inv ? -1 : 1, y = Y(f.level) - up * 2;
        ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + up * 8); ctx.fill();
        if (f === main && o.tag) { ctx.lineWidth = 1; ctx.setLineDash([2, 3]); for (const [, v] of figureLevels(f)) { const q = Y(v); ctx.beginPath(); ctx.moveTo(Math.max(0, x), q); ctx.lineTo(w, q); ctx.stroke(); } ctx.setLineDash([]); }
      }
    }
    // назва — над фігурою, біля її початку; де вже щось стоїть, вище або нижче, а перед міткою біля шкали — лівіше
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.strokeStyle = rgba(theme.bg, 0.85); ctx.lineWidth = 3; ctx.font = `11px ${FONT}`;
    const marks = tagList(yAxis, h).filter(t => t.name).map(t => ({ x: w - ctx.measureText(t.name).width - 18, y: t.at })), edge = y => Math.min(w - 6, ...marks.filter(m => Math.abs(m.y - y) < 17).map(m => m.x));
    const head = w < 300 ? 78 : w < 440 ? 58 : 41, rows = 20 * chart.getIndicators({ paneId: PANE }).length; // ліворуч угорі стоять символ, ціни й назви індикаторів
    ctx.font = `12px ${FONT}`;
    const line = Math.max(260, figureLegend(r, o).reduce((x, [text]) => x + ctx.measureText(text).width + 6, 18 + ctx.measureText('Pattern').width)), roof = x => 8 + (x < line ? head + rows : x < 430 ? head : 18);
    const free = ([x, y], size) => x >= 6 && y > roof(x) && y < h - 26 && !put.some(p => p.l < x + size + 4 && p.r > x - 4 && Math.abs(p.y - y) < 14);
    const say = (text, [x, y], size, c) => { ctx.strokeText(text, x, y); ctx.fillStyle = c; ctx.fillText(text, x, y); own.push({ l: x, r: x + size, y }); put.push(own.at(-1)); };
    if (box) {
      const place = (at, size, neat) => at.find(p => free(p, size) && neat(p)) ?? at.find(p => free(p, size)); // спершу вільне й охайне місце, потім хоч якесь вільне
      ctx.font = `600 11px ${FONT}`;
      for (const [i, d, text] of rangeMarks(box)) { // підпис стоїть під своєю свічкою чи над нею, а де тісно або проходить межа — далі від неї
        const size = ctx.measureText(text).width, x = X(i) - size / 2, y = Y(d > 0 ? r.bars[i].high : r.bars[i].low), up = d > 0 !== scale.inv ? -1 : 1, at = place([11, 24, 37].map(q => [x, y + up * q]).filter(p => x + size <= edge(p[1])), size, p => [top, low].every(q => Math.abs(q - p[1]) > 7));
        if (at) say(text, at, size, hue);
      }
      ctx.font = `${main ? 400 : 600} 12px ${FONT}`;
      const text = rangeName(box), size = ctx.measureText(text).width, hi = Math.min(top, low), lo = Math.max(top, low);
      /** Чи нема під написом свічок. */
      const clear = ([x, y]) => list.slice(Math.max(0, Math.floor((x - x0) / bar)), Math.max(0, Math.ceil((x + size - x0) / bar) + 1)).every(k => { const a = Y(k.high), b = Y(k.low); return Math.max(a, b) < y - 7 || Math.min(a, b) > y + 7; });
      const at = right > 0 && left < w && place([hi - 11, lo + 11, hi - 26, lo + 26, 0].flatMap(y => [y => Math.min(right, edge(y)) - size, y => Math.min(Math.max(6, left), edge(y) - size)].map(x => { const q = y || roof(x(0)) + 1; return [x(q), q]; })), size, clear); // назва — за межею, краще праворуч, а коли обидві межі за екраном — угорі
      if (at) say(text, at, size, hue);
    }
    for (const f of r.figs) {
      ctx.font = `${f === main ? 600 : 400} 12px ${FONT}`;
      const text = figureName(f), size = ctx.measureText(text).width, start = Math.max(6, Math.min(X(f.s), w - size - 6));
      if (X(f.at ?? last) < 0 || X(f.s) > w) continue;
      const ys = [...f.pts.filter(p => !p.soft).map(p => Y(p.d > 0 ? r.bars[p.i].high : r.bars[p.i].low)), ...[f.top, f.low].map(l => Y(Math.max(lineAt(l, Math.max(f.s, (start - x0) / bar - r.off)), 1e-12)))], hi = Math.min(...ys), lo = Math.max(...ys);
      const at = [hi - 12, hi - 27, lo + 12, lo + 27, hi - 42, lo + 42, roof(start) + 1].map(y => [Math.min(start, edge(y) - size), y]).find(p => free(p, size));
      if (at) say(text, at, size, figureColor(f, o));
    }
    ctx.restore();
    return true;
  },
});
/** Що зараз показує автофібоначчі (GRID), зони корекції (QUART), трендові (TREND), хвилі (WAVE), зони (ZONE) чи фігури (FIGURE) і яка ціна — для віконця налаштувань. */
export const autoNow = id => {
  const { result: [r] = [], calcParams } = chart.getIndicators({ id: 'i_' + id })[0] ?? {};
  return { price: chart.getDataList().at(-1)?.close, ...r, ...(id === 'WAVE' && r && { next: nextNow(r, calcParams[0]) }) };
};

// ---------------------------------------------------------- мітки на шкалі

const tags = { hl: true, ma: true, mk: true };
const TAG_H = 18;
/** Що показати на шкалі й на якій висоті: мітки розсуваються, щоб не закрити ціну й одна одну. */
function tagList(yAxis, height) {
  const list = chart.getDataList(), last = list.at(-1), out = [];
  if (!last) return out;
  const add = (v, o) => { const y = yAxis.convertToPixel(v); if (Number.isFinite(y) && y >= 0 && y <= height) out.push({ v, y, at: y, ...o }); };
  if (tags.hl) {
    const [a, b] = onScreen();
    let hi = -Infinity, lo = Infinity;
    for (let i = a; i <= b; i++) { hi = Math.max(hi, list[i].high); lo = Math.min(lo, list[i].low); }
    if (hi >= lo) { add(hi, { name: 'High', bg: theme.hl }); add(lo, { name: 'Low', bg: theme.hl }); }
  }
  if (tags.ma) for (const id of ['MA', 'EMA']) {
    const ind = chart.getIndicators({ id: 'i_' + id })[0], r = ind?.result.at(-1);
    if (r) ind.calcParams.forEach((_, i) => { const v = r[id.toLowerCase() + (i + 1)]; if (Number.isFinite(v)) add(v, { bg: ind.styles.lines[i].color }); });
  }
  const trend = chart.getIndicators({ id: 'i_TREND' })[0], o = trend?.calcParams[0];
  if (o?.tag) for (const l of trend.result[0]?.lines ?? []) add(l.now, { bg: trendColor(l, o) });
  const wave = chart.getIndicators({ id: 'i_WAVE' })[0], { aim, cs } = wave?.calcParams[0] ?? {}, aims = new Map(); // у різних ступенів злам буває спільний
  if (aim) { const next = nextNow(wave.result[0], wave.calcParams[0]); for (const w of wavesSeen(wave.result[0])) if (w.t) for (const [word, v] of [[tr('ціль'), next?.goals.get(w.deg) ?? w.goal], [tr('злам'), w.stop]]) if (v > 0) aims.set(word + v, { v, bg: ink(cs[w.deg]), name: word, ...aims.get(word + v), of: [...(aims.get(word + v)?.of ?? []), label(w.t, w.deg)] }); }
  for (const { v, bg, name, of } of aims.values()) add(v, { bg, name: `${name} ${of.join(' ')}` });
  const fig = chart.getIndicators({ id: 'i_FIGURE' })[0], fo = fig?.calcParams[0]; // рівні — лише в головної: від кожної шкала заросла б
  if (fo?.tag) for (const [name, v, bg] of levelsNow(fig.result[0], fo)) if (v > 0) add(v, { bg, name });
  // плашка ціни з відліком займає від −11 до +25 px навколо своєї лінії
  const py = yAxis.convertToNicePixel(last.close), half = TAG_H / 2;
  let edge = py - 11;
  const s = scale.inv ? -1 : 1; // на перевернутій шкалі вище стоїть менша ціна
  for (const t of out.filter(t => t.y < py).sort((a, b) => b.y - a.y || s * (a.v - b.v))) { t.at = Math.min(Math.max(t.y, half), edge - half); edge = t.at - half; }
  edge = py + 25;
  for (const t of out.filter(t => t.y >= py).sort((a, b) => a.y - b.y || s * (b.v - a.v))) { t.at = Math.max(Math.min(t.y, height - half), edge + half); edge = t.at + half; }
  return out.filter(t => t.at >= half && t.at <= height - half);
}
const tagText = (x, t, text, align) => ({
  type: 'text', ignoreEvent: true, attrs: { x, y: t.at, text, align, baseline: 'middle' },
  styles: { style: 'fill', color: onColor(t.bg), backgroundColor: t.bg, size: 11, family: FONT, weight: 'normal', borderSize: 0, borderRadius: 2, paddingLeft: 5, paddingRight: 5, paddingTop: 3, paddingBottom: 3 },
});
K.registerOverlay({
  name: 'tags', totalStep: 2, needDefaultPointFigure: false, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false,
  createPointFigures: ({ yAxis, bounding }) => tagList(yAxis, bounding.height).filter(t => t.name).flatMap(t => [
    { type: 'line', ignoreEvent: true, attrs: { coordinates: [{ x: 0, y: t.y }, { x: bounding.width, y: t.y }] }, styles: { style: 'dashed', dashedValue: [1, 4], size: 1, color: theme.cross } },
    tagText(bounding.width, t, t.name, 'right'),
  ]),
  createYAxisFigures: ({ yAxis, bounding }) => tagList(yAxis, bounding.height).map(t => tagText(0, t, num(t.v, chart.getSymbol()?.pricePrecision ?? 2), 'left')),
});
// Відкриття ринків: вертикаль на свічці, всередині якої ринок відкрився.
K.registerOverlay({
  name: 'markets', totalStep: 2, needDefaultPointFigure: false, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false,
  createPointFigures({ xAxis, bounding }) {
    const list = chart.getDataList(), { from, to } = chart.getVisibleRange(), last = list.length - 1, ms = cur.tf?.ms;
    if (!tags.mk || last < 0 || ms >= 864e5) return [];
    const perDay = (864e5 / ms) * chart.getBarSpace().bar;
    if (perDay < 60) return []; // дрібно: лінії злилися б
    const a = list[Math.min(Math.max(0, from), last)].timestamp, out = [];
    let i = Math.max(0, from);
    for (const { t, mk } of opens(a, list[last].timestamp + Math.max(1, to - last + 60) * ms).sort((x, y) => x.t - y.t)) {
      while (i < last && list[i + 1].timestamp <= t) i++;
      const x = xAxis.convertToPixel(i < last ? i : last + Math.floor((t - list[last].timestamp) / ms));
      if (x < 0 || x > bounding.width) continue;
      out.push({ type: 'line', ignoreEvent: true, attrs: { coordinates: [{ x, y: 0 }, { x, y: bounding.height }] }, styles: { style: 'dashed', dashedValue: [2, 4], size: 1, color: rgba(theme.cross, 0.45) } });
      out.push({ type: 'text', ignoreEvent: true, attrs: { x: x + 2, y: bounding.height - 2, text: perDay < 160 ? mk.name[0] : mk.name, align: 'left', baseline: 'bottom' }, styles: { style: 'fill', color: theme.text, size: 10, family: FONT, weight: 'normal', borderSize: 0, backgroundColor: 'transparent', paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 } });
    }
    return out;
  },
});
/** Часовий пояс осі; денні й довші свічки завжди за UTC, бо відкриваються о 00:00 UTC. */
let zone = 'UTC';
export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const useZone = () => chart.setTimezone(cur.tf?.ms >= 864e5 || zone === 'UTC' ? 'UTC' : zone === 'local' ? localZone() : zone);
export function setZone(z) { zone = z; useZone(); }
export function setTags(o) { Object.assign(tags, o); chart.setStyles(styles(theme, look)); }

/** Легенда середніх: лише періоди кольором лінії, а значення — коли водиш прицілом. */
const maLegend = ({ indicator: ind, crosshair: c }) => ({
  name: ind.shortName, calcParamsText: '', features: [],
  legends: ind.calcParams.map((n, i) => {
    const color = ind.styles.lines[i].color, v = c.paneId ? ind.result[c.dataIndex]?.[ind.name.toLowerCase() + (i + 1)] : null;
    return { title: { text: String(n) + (v ? ' ' : ''), color }, value: { text: v ? num(v, chart.getSymbol()?.pricePrecision ?? 2) : '', color } };
  }),
});

// ------------------------------------------------------------------ стиль

const txt = (o = {}) => ({ family: FONT, weight: 'normal', size: 11, ...o });
function styles(t, type) {
  const tag = { ...txt(), color: '#fff', backgroundColor: t.tag, borderColor: t.tag, borderSize: 0, borderRadius: 2 };
  const { up, dn } = t, wu = t.wick ?? up, wd = t.wick ?? dn;
  const axis = { axisLine: { color: t.line }, tickLine: { show: false }, tickText: txt({ color: t.muted, marginStart: 6, marginEnd: 6 }) };
  return {
    grid: { horizontal: { style: 'solid', color: t.grid }, vertical: { style: 'solid', color: t.grid } },
    candle: {
      type,
      bar: { upColor: up, downColor: dn, noChangeColor: up, upBorderColor: up, downBorderColor: dn, noChangeBorderColor: up, upWickColor: wu, downWickColor: wd, noChangeWickColor: wu },
      area: { lineColor: t.area, lineSize: 2, backgroundColor: [{ offset: 0, color: rgba(t.area, 0.02) }, { offset: 1, color: rgba(t.area, 0.25) }], point: { animation: false, color: t.area } },
      priceMark: {
        high: { show: !tags.hl, color: t.muted, textSize: 11, textFamily: FONT }, low: { show: !tags.hl, color: t.muted, textSize: 11, textFamily: FONT },
        last: {
          upColor: t.mark ?? up, downColor: t.mark ?? dn, noChangeColor: t.mark ?? up, line: { style: 'dashed', dashedValue: [2, 3] }, text: { ...txt({ size: 12 }), color: t.last },
          extendTexts: [{ show: true, style: 'fill', updateInterval: 1000, position: 'below_price', ...txt(), color: t.last, paddingLeft: 4, paddingRight: 4, paddingTop: 1, paddingBottom: 4, borderStyle: 'solid', borderSize: 0, borderColor: 'transparent', borderDashedValue: [2, 2], borderRadius: 2, backgroundColor: null }],
        },
      },
      tooltip: {
        offsetLeft: 4, offsetTop: 4,
        title: { ...txt({ size: 14, weight: '600' }), color: t.text, marginLeft: 6, marginTop: 4, marginBottom: 2, template: '{ticker} · {tf} · {ex}' },
        legend: { ...txt({ size: 12 }), color: t.muted, marginLeft: 6, marginRight: 0, marginTop: 3, marginBottom: 2, template: legend },
      },
    },
    indicator: {
      lines: ['#2962ff', '#ff9800', '#9c27b0', '#00bcd4', '#e91e63'].map(color => ({ style: 'solid', smooth: false, size: 1.5, dashedValue: [2, 2], color })),
      tooltip: { offsetLeft: 4, title: { ...txt({ size: 12 }), color: t.text, marginLeft: 6, marginRight: 4 }, legend: { ...txt({ size: 12 }), color: t.muted, marginLeft: 2, marginRight: 4 } },
    },
    xAxis: axis, yAxis: axis,
    separator: { color: t.line },
    crosshair: { horizontal: { line: { color: t.cross, dashedValue: [3, 3] }, text: tag }, vertical: { line: { color: t.cross, dashedValue: [3, 3] }, text: tag } },
  };
}

const num = (v, p) => v.toFixed(p).replace(/^(-?\d+)/, m => m.replace(/\B(?=(\d{3})+$)/g, ','));
function legend({ prev, current: k }) {
  const p = chart.getSymbol()?.pricePrecision ?? 2, base = prev?.close ?? k.open, ch = k.close - base;
  const color = tone(k.close >= k.open);
  const f = (t, v) => ({ title: { text: t + ' ', color: theme.muted }, value: { text: num(v, p), color } });
  return [f(tr('В'), k.open), f(tr('Мкс'), k.high), f(tr('Мін'), k.low), f(tr('З'), k.close),
    { title: '', value: { text: `${ch >= 0 ? '+' : '−'}${num(Math.abs(ch), p)} (${ch >= 0 ? '+' : '−'}${Math.abs((ch / base) * 100).toFixed(2)}%)`, color: tone(ch >= 0) } }];
}

// -------------------------------------------------------------- життєвий цикл

let chart, hooks;
export const cur = { id: null, tf: null };
/** Тло й кольори росту та падіння для профілю обсягу, помітні на цьому тлі. */
export const ends = () => ({ up: ink('#26a69a'), dn: ink('#ef5350'), bg: theme.bg });
/** Колір тексту, що читається на плашці кольору hex. */
export const onColor = (hex, limit = 0.3) => (lum(parseInt(hex.slice(1), 16)) > limit ? '#000000' : '#ffffff');
let token = 0, quiet = false, ready = null, push = null, off = null, loadedAt = 0, retry = null;

const pad = n => String(n).padStart(2, '0');
function countdown({ data }) {
  if (!cur.tf) return '';
  let s = Math.floor((barEnd(data.timestamp, cur.tf) - Date.now()) / 1000);
  if (s < 0) return '';
  if (s >= 86400) return tr('{0}д {1}г', Math.floor(s / 86400), Math.floor((s % 86400) / 3600));
  return (s >= 3600 ? pad(Math.floor(s / 3600)) + ':' : '') + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
}
const DF = {};
function when(ts, opt) {
  const tz = chart.getTimezone(), k = tz + JSON.stringify(opt);
  return (DF[k] ??= new Intl.DateTimeFormat(locale, { timeZone: tz, ...opt })).format(ts).replace(/\s?р\.$/, '').replace('.', '');
}
function formatDate({ timestamp: ts, template, type }) {
  const hm = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  if (type === 'xAxis') {
    if (template === 'HH:mm') return when(ts, hm);
    if (template === 'YYYY') return when(ts, { year: 'numeric' });
    if (template === 'YYYY-MM') return when(ts, { month: 'short' });
    return when(ts, { day: 'numeric', month: 'short' });
  }
  const d = when(ts, { weekday: 'short', day: 'numeric', month: 'short', year: '2-digit' });
  return cur.tf && cur.tf.ms < 86400e3 ? `${d}  ${when(ts, hm)}` : d;
}

const BAR = 7, LIMIT = { min: 1, max: 60 }; // звична ширина свічки та її межі
const ROOM = 56, ROOM_GRID = 112, ROOM_QUART = 126, STEP = 32; // вільне місце праворуч від останньої свічки; з автофібоначчі там стоять підписи рівнів, а з продовженням хвиль — до чотирьох поворотів через STEP
const gridRoom = o => (o.tag ? ROOM_GRID + (o.src.length > 1 ? 16 : 0) : ROOM); // з кількома таймфреймами підпис починається з таймфрейму
let room;
const GAP = [0.18, 0.2]; // вільне місце над свічками й під ними: унизу стоїть обсяг
/** Подвійний дотик по шкалі часу повертає звичний масштаб і останню свічку, як у TradingView. Для шкали ціни це вміє бібліотека. */
function timeAxisTaps(el) {
  let down = null, last = null;
  const on = e => { const r = chart.getDom('x_axis_pane', 'main')?.getBoundingClientRect(); return r && e.clientY >= r.top && e.clientY <= r.bottom && e.clientX >= r.left && e.clientX <= r.right; };
  el.addEventListener('pointerdown', e => { down = e.isPrimary && on(e) ? e : null; if (!down) last = null; }, true);
  el.addEventListener('pointercancel', () => { down = last = null; }, true);
  el.addEventListener('pointerup', e => {
    const tap = down && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 8 && e.timeStamp - down.timeStamp < 350;
    if (tap && last && e.timeStamp - last.timeStamp < 450 && Math.abs(e.clientX - last.clientX) < 30) { last = null; chart.setBarSpace(BAR); chart.scrollToRealTime(); }
    else last = tap ? e : null;
    down = null;
  }, true);
}

export function create(el, h) {
  hooks = h;
  K.registerLocale('uk', { time: '', open: '', high: '', low: '', close: '', volume: '', change: '', turnover: '', second: tr('с'), minute: tr('хв'), hour: tr('г'), day: tr('Д'), week: tr('Т'), month: tr('М'), year: tr('Р') });
  chart = K.init(el, { locale: 'uk', formatter: { formatDate, formatExtendText: countdown, formatBigNumber: v => big(+v).replace(/\.?0+(?=[KMB]$)/, '') }, layout: { barSpaceLimit: LIMIT, yAxis: { gap: { top: GAP[0], bottom: GAP[1] } } } });
  chart.setBarSpace(BAR);
  timeAxisTaps(el);
  chart.setOffsetRightDistance(room = ROOM);
  chart.setDataLoader({
    async getBars({ type, timestamp, callback }) {
      if (quiet) return;
      const tk = token;
      if (type === 'init') return callback(ready.bars, { forward: ready.more, backward: false });
      if (type !== 'forward') return callback([], false);
      try {
        const r = await fetchBars(cur.id, cur.tf, { end: timestamp });
        if (tk === token) callback(r.bars, { forward: r.more, backward: false });
      } catch {
        // пауза, щоб гортання без мережі не довбало біржу
        setTimeout(() => { if (tk === token) callback([], { forward: true, backward: false }); }, 3000);
      }
    },
    subscribeBar({ callback }) {
      push = callback;
      off?.();
      off = subBars(cur.id, cur.tf, onBar);
    },
    unsubscribeBar() { off?.(); off = null; push = null; },
  });
  freePan();
  axisSpeed();
  stickyCross();
  chart.createOverlay({ name: 'tags', id: '__tags', paneId: PANE, lock: true, zLevel: -1, points: [{ timestamp: Date.now(), value: 1 }] });
  chart.createOverlay({ name: 'markets', id: '__markets', paneId: PANE, lock: true, zLevel: -2, points: [{ timestamp: Date.now(), value: 1 }] });
  onReconnect(() => { if (Date.now() - loadedAt > 3000) catchUp(); });
  const again = id => { if (id === cur.id && shown) { fresh++; setIndicators(shown); } };
  onHistory(again); onInterest(again);
  return chart;
}

function onBar(b) {
  const last = chart.getDataList().at(-1);
  if (!push || !last || b.timestamp < last.timestamp) return;
  feed(cur.id, b, cur.tf);
  push(b);
  hooks.tick?.(b);
}

/** Відкрити символ/таймфрейм. Старий графік стоїть, доки не прийдуть нові свічки. */
export async function show(id, tfId) {
  const tk = ++token, tf = tfOf(tfId), same = cur.id === id;
  if (!same || cur.tf !== tf) crossOff();
  clearTimeout(retry);
  hooks.loading(true, id, tf);
  let r;
  try {
    r = await fetchBars(id, tf);
    if (tk === token && !r.bars.length) throw new FeedError('symbol');
  } catch (e) {
    if (tk !== token) return;
    hooks.loading(false);
    hooks.error(e.message, id, tf);
    if (['offline', 'network', 'limit'].includes(e.message)) retry = setTimeout(() => show(id, tfId), 12000);
    return;
  }
  if (tk !== token) return;
  ready = r; loadedAt = Date.now();
  const s = info(id);
  if (!same) hooks.leave();
  quiet = true;
  cur.id = id; cur.tf = tf;
  useZone();
  chart.setSymbol({ ticker: s.ticker, ex: s.exName, tf: tf.label, pricePrecision: r.prec, volumePrecision: 2 });
  quiet = false;
  chart.setPeriod({ type: tf.period[0], span: tf.period[1] });
  hooks.loading(false);
  hooks.shown(id, tf, same);
}

/** Дотягнути свічки, пропущені поки телефон спав або рвалась мережа. */
let catching = false;
export async function catchUp() {
  const tk = token, last = chart.getDataList().at(-1);
  if (!last || !push || catching) return;
  catching = true;
  try {
    const need = Math.ceil((Date.now() - last.timestamp) / cur.tf.ms) + 2;
    if (need > 250) return show(cur.id, cur.tf.id);
    const { bars } = await fetchBars(cur.id, cur.tf, { limit: Math.max(need, 3) });
    if (tk === token) bars.forEach(onBar);
  } catch { /* наступне перепідключення спробує ще раз */ } finally { catching = false; }
}
export const reload = () => cur.id && show(cur.id, cur.tf.id);

// ---------------------------------------------------------- шкала цін

const axis = () => chart.getYAxes({ paneId: PANE })[0];
export const isAuto = () => axis()?.getAutoCalcTickFlag() !== false;
export function autoScale() {
  axis().setAutoCalcTickFlag(true);
  chart.overrideYAxis({ paneId: PANE });
}
/**
 * Вільне перетягування по вертикалі. Сама бібліотека рухає ціну лише після ручного
 * масштабу шкали й робить це у звичайних цінах, що ламає логарифмічну шкалу.
 * Бібліотека лежить у vendor/ зафіксованою версією, тому внутрішній метод стабільний.
 */
function freePan() {
  const ev = chart._chartEvent, lib = ev._processMainScrollingEvent;
  let g = null;
  ev._processMainScrollingEvent = function (widget, e) {
    if (widget.getPane().getId() !== PANE) return lib.call(this, widget, e);
    const s = this._startScrollCoordinate;
    if (!s) return;
    const y = axis();
    if (g?.s !== s) g = { s, r: { ...y.getRange() }, y0: isAuto() ? null : s.y };
    const dx = e.x - s.x, dy = e.y - s.y;
    // з автошкали сходимо лише від явно вертикального руху
    if (g.y0 === null && Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.2) g.y0 = e.y;
    if (g.y0 !== null) {
      const r = g.r, d = ((e.y - g.y0) / widget.getBounding().height) * r.realRange * (y.reverse ? -1 : 1);
      const realFrom = r.realFrom + d, realTo = r.realTo + d, p = { range: r };
      const from = y.realValueToValue(realFrom, p), to = y.realValueToValue(realTo, p);
      const displayFrom = y.realValueToDisplayValue(realFrom, p), displayTo = y.realValueToDisplayValue(realTo, p);
      y.setRange({ from, to, range: to - from, realFrom, realTo, realRange: realTo - realFrom, displayFrom, displayTo, displayRange: displayTo - displayFrom });
    }
    this._chart.getChartStore().scroll(dx);
  };
}

/**
 * Швидкість розтягування шкал — за формулами TradingView (lightweight-charts: PriceScale.scaleTo, TimeScale.scaleTo).
 * Де бібліотека й без того швидша (верх шкали цін, лівий край дат), лишаємо її швидкість.
 */
function axisSpeed() {
  const ev = chart._chartEvent, store = ev._chart.getChartStore(), { min, max } = LIMIT;
  const startX = ev._processXAxisScrollStartEvent, startY = ev._processYAxisScaleStartEvent, moveY = ev._processYAxisScalingEvent, zoomY = ev._zoomYAxis;
  const faster = (a, b) => (Math.abs(Math.log(a)) > Math.abs(Math.log(b)) ? a : b);
  // відстані бібліотека міряє від краю сторінки, а на десктопі графік починається за смугою й панеллю
  const at = e => { const r = chart.getDom().getBoundingClientRect(); return { ...e, pageX: e.pageX - r.left, pageY: e.pageY - r.top }; };
  let x0 = 0, px0 = 1, bar0 = BAR, y0 = 0, k = null;
  ev._processXAxisScrollStartEvent = function (w, e) { x0 = e.x; px0 = Math.max(1, at(e).pageX); bar0 = store.getBarSpace().bar; return startX.call(this, w, e); };
  ev._processXAxisScrollingEvent = function (w, e) {
    const W = w.getBounding().width, left = Math.max(1, W - e.x) / Math.max(1, W - x0);
    const want = Math.max(min, Math.min(max, bar0 * faster(left, Math.exp(px0 / Math.max(1, at(e).pageX) - 1))));
    store.zoom(10 * (want / store.getBarSpace().bar - 1), { x: W }, 'main'); // правий край стоїть на місці
    return false;
  };
  ev._processYAxisScaleStartEvent = function (w, e) { y0 = e.y; return startY.call(this, w, at(e)); };
  ev._processYAxisScalingEvent = function (w, e) {
    const H = w.getBounding().height, pad = (H - 1) * 0.2;
    k = (H - y0 + pad) / (Math.max(0, H - e.y) + pad);
    const q = at(e);
    try { return moveY.call(this, w, { ...q, pageY: Math.max(1, q.pageY) }); } finally { k = null; }
  };
  ev._zoomYAxis = function (axis, s, range) { return zoomY.call(this, axis, k === null ? s : Math.max(0.03, Math.min(30, faster(s, k))), range); };
}

/**
 * Перехрестя на дотик, як у TradingView: вмикає довгий дотик, після відпускання воно лишається,
 * далі протягування будь-де на графіку веде його на ту саму відстань — тож палець його не закриває.
 * Короткий дотик прибирає. Сама бібліотека гасить перехрестя, щойно торкнутись осторонь.
 */
let crossOff = () => {};
function stickyCross() {
  const ev = chart._chartEvent, store = ev._chart.getChartStore(), lib = {};
  for (const k of ['touchStartEvent', 'touchMoveEvent', 'touchEndEvent', 'tapEvent', 'longTapEvent']) lib[k] = ev[k];
  const panes = () => ev._chart.getDrawPanes().filter(p => p.getId() !== 'x_axis_pane').map(p => ({ id: p.getId(), b: p.getMainWidget().getBounding() }));
  const onMain = t => ev._findWidgetByEvent(t).widget?.getName() === 'main';
  let on = false, g = null, w0 = null, t0 = null, w0Cross = false; // g — жест: де перехрестя, де був палець, чи рухався; w0 — з чого жест почався
  const put = () => {
    const all = panes(), low = all.at(-1).b, w = all[0].b;
    g.x = Math.max(w.left + 1, Math.min(w.left + w.width - 1, g.x));
    g.y = Math.max(w.top + 1, Math.min(low.top + low.height - 1, g.y));
    const p = all.find(({ b }) => g.y >= b.top && g.y <= b.top + b.height);
    if (p) store.setCrosshair({ x: g.x - p.b.left, y: g.y - p.b.top, paneId: p.id });
  };
  crossOff = () => { if (on) { on = false; g = null; store.setCrosshair(); } };
  ev.touchStartEvent = function (t) {
    g = null; t0 = t; w0 = this._findWidgetByEvent(t).widget;
    const c = store.getCrosshair(), p = on && panes().find(q => q.id === c.paneId);
    if (!p) on = false; // перехрестя вже зняло малювання
    w0Cross = on;
    if (!p || !onMain(t)) return lib.touchStartEvent.call(this, t);
    this.stopFlingScroll(); this._touchZoomed = false; this._startScrollCoordinate = null;
    g = { x: c.x + p.b.left, y: c.y + p.b.top, from: null, at: performance.now() };
    return true;
  };
  ev.longTapEvent = function (t) {
    if (g || !onMain(t)) return true;
    on = true; g = { x: t.x, y: t.y, from: { x: t.x, y: t.y }, first: true };
    put(); navigator.vibrate?.(8);
    return true;
  };
  ev.touchMoveEvent = function (t) {
    if (!g) {
      // шкала чи графік тримаються пальця до кінця жесту, навіть коли він з них зісковзнув
      if (!w0 || this._findWidgetByEvent(t).widget === w0) return lib.touchMoveEvent.call(this, t);
      const e = this._makeWidgetEvent(t, w0), name = w0.getName();
      if (name === 'xAxis') this._processXAxisScrollingEvent(w0, e);
      else if (name === 'yAxis') this._processYAxisScalingEvent(w0, e);
      else if (name === 'main' && !w0.dispatchEvent('pressedMouseMoveEvent', e)) this._processMainScrollingEvent(w0, e);
      return true;
    }
    if (g.from) { g.x += t.x - g.from.x; g.y += t.y - g.from.y; put(); }
    g.from = { x: t.x, y: t.y };
    return true;
  };
  ev.touchEndEvent = function (t) {
    if (g && !g.first) { if (!g.from && !this._touchZoomed && performance.now() - g.at < 400) crossOff(); return true; }
    const out = !g && w0 && this._findWidgetByEvent(t).widget !== w0;
    return lib.touchEndEvent.call(this, out ? { ...t, x: t0.x, y: t0.y } : t);
  };
  ev.tapEvent = function (t) {
    if (g || w0Cross) return true;
    this._touchCancelCrosshair = true; // короткий дотик лише вибирає фігуру
    return lib.tapEvent.call(this, t);
  };
}

let look = 'candle_solid';
export function setTheme(name, type) {
  theme = THEMES[name]; look = type;
  chart.setStyles(styles(theme, type));
  if (shown) setIndicators(shown); // лінії індикаторів теж беруть кольори з палітри
}
const scale = { log: false, inv: false };
export const inverted = () => scale.inv;
/**
 * Логарифмічна й перевернута шкала цін. Для іншої назви бібліотека створює нову вісь із власними полями й напрямом,
 * тому задаємо все разом. Поля в неї прив’язані до ціни: top — з боку дорожчого, тож на перевернутій міняються місцями.
 */
export function setScale(o) {
  /** Шкала показує й повороти продовження хвиль та рівні вибраної фігури, скільки їх уміщається: свічкам лишається щонайменше половина висоти. */
  const createRange = ({ defaultRange: { from, to } }) => {
    const wave = chart.getIndicators({ id: 'i_WAVE' })[0], fig = chart.getIndicators({ id: 'i_FIGURE' })[0], seen = fig?.result[0], one = seen?.figs[0] ?? seen?.range, f = scale.log ? v => Math.sign(v) * Math.log10(1 + Math.abs(v)) : v => v, most = 2 * (f(to) - f(from)); // логарифм — той самий, що в осі бібліотеки
    const more = [...(wave && nextNow(wave.result[0], wave.calcParams[0])?.path || []).map(z => z.p), ...(one && one.key === fig.calcParams[0].only ? (seen.figs.length ? figureLevels : rangeLevels)(one).map(l => l[1]).filter(p => p > 0) : [])];
    if (chart.getVisibleRange().to >= chart.getDataList().length) for (const p of more) {
      const lo = Math.min(from, p), hi = Math.max(to, p);
      if (!(f(hi) - f(lo) <= most)) break;
      from = lo; to = hi;
    }
    return { from, to, range: to - from, realFrom: f(from), realTo: f(to), realRange: f(to) - f(from), displayFrom: from, displayTo: to, displayRange: to - from };
  };
  // зсунуту руками шкалу бібліотека скидає в автоматичну; переворот має лишити той самий проміжок цін
  const keep = (o.log ?? scale.log) === scale.log && !isAuto() ? { ...axis().getRange() } : null;
  Object.assign(scale, o);
  const [top, bottom] = scale.inv ? [GAP[1], GAP[0]] : GAP;
  chart.overrideYAxis({ paneId: PANE, name: scale.log ? 'logarithm' : 'normal', reverse: scale.inv, gap: { top, bottom }, createRange });
  axis().minSpan = () => (scale.log ? 0.05 : 1) * 10 ** -(chart.getSymbol()?.pricePrecision ?? 2); // бібліотека бере найменшу точність з-поміж індикаторів, і монета за мільйонні частки лягала в пряму лінію
  if (keep) { axis().setRange(keep); chart.resize(); }
}

let shown = null, fresh = 0; // fresh міняється з приходом історії: за ним бібліотека бачить, що треба перерахувати
export function setIndicators(state) {
  shown = state;
  const opt = tuned(state.opt), wide = Math.max(state.GRID ? gridRoom(opt.fib) : ROOM, state.QUART && opt.echo.tag ? ROOM_QUART : 0, state.WAVE && opt.wave.next ? 4 * STEP + 24 : 0);
  if (wide !== room) chart.setOffsetRightDistance(room = wide);
  for (const [id, def] of Object.entries(INDS)) {
    const want = state[id], iid = 'i_' + id, paneId = def.main ? PANE : 'p_' + id;
    const have = chart.getIndicators({ id: iid }).length > 0;
    if (!want) { if (have) chart.removeIndicator({ id: iid }); continue; }
    const st = def.colors ? { styles: { lines: (theme.lines?.[id] ?? def.colors).map(color => ({ style: 'solid', smooth: false, size: 1.5, dashedValue: [2, 2], color })) } } : {};
    const params = def.opt ? [...(def.def ? [gridsOf(want)] : []), opt[def.opt], fresh] : def.net ? [fresh] : def.def && want;
    const conf = { name: def.kl, id: iid, paneId, ...(params ? { calcParams: params } : {}), ...(def.max ? { createTooltipDataSource: maLegend } : {}), ...st };
    if (have) chart.overrideIndicator(conf);
    else {
      chart.createIndicator(conf, true);
      if (!def.main) chart.setPaneOptions({ id: paneId, height: Math.min(120, Math.round(innerHeight * 0.15)), minHeight: 50 });
    }
  }
}
