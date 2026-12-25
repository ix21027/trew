// Графік: тема, індикатори, завантаження свічок і живе оновлення.
import { fetchBars, subBars, onReconnect, barEnd, info, tfOf, FeedError } from './data.js';
import { rgba } from './tools.js';
import { liveGrids, meets } from './grid.js';
import { trendLines, finer, nearest, priceAt, indexAt, timeAt, month } from './trend.js';
import { history, feed, onHistory } from './hist.js';
import { count, anchor, label } from './wave.js';
import { tuned, gridsOf, levelsOf, shownLevels, slot, END, GOAL } from './auto.js';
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

export const INDS = {
  VOL: { name: tr('Об’єм'), main: true, kl: 'TVOL', def: null },
  MA: { name: tr('Ковзна середня (MA)'), main: true, kl: 'MA', def: [50, 200], max: 5, colors: ['#2962ff', '#ff9800', '#9c27b0', '#00bcd4', '#e91e63'] },
  EMA: { name: tr('Експоненційна середня (EMA)'), main: true, kl: 'EMA', def: [25, 60, 120, 240], max: 5, colors: ['#ab47bc', '#26a69a', '#ff7043', '#42a5f5', '#ec407a'] },
  BOLL: { name: tr('Смуги Боллінджера'), main: true, kl: 'BOLL', def: [20, 2], colors: ['#f23645', '#2962ff', '#089981'] },
  GRID: { name: tr('Автофібоначчі'), note: tr('чинні сітки й збіги таймфреймів'), main: true, kl: 'TGRID', def: [2], opt: 'fib' },
  TREND: { name: tr('Трендові лінії'), note: tr('лінії, до яких ціна ще може дійти'), main: true, kl: 'TREND', def: null, opt: 'trend' },
  WAVE: { name: tr('Хвилі Елліотта'), note: tr('імпульс 1–5 і корекція A-B-C'), main: true, kl: 'WAVE', def: null, opt: 'wave' },
  RSI: { name: 'RSI', kl: 'TRSI', def: [14] },
  MACD: { name: 'MACD', kl: 'TMACD', def: [12, 26, 9] },
  STOCH: { name: tr('Стохастик'), kl: 'TSTOCH', def: [14, 1, 3] },
  ATR: { name: 'ATR', kl: 'TATR', def: [14] },
};

/** Колір чисел у легенді: зелений/червоний або, де задано палітрою, як текст. */
const tone = up => theme.val ?? (up ? theme.up : theme.dn);
const big = v => (v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(2) + 'K' : v.toFixed(v < 10 ? 2 : 0));

/** Перша й остання свічки, чия середина справді на екрані. Коли справа порожньо, бібліотека вважає видимими й ті, що за лівим краєм. */
function onScreen() {
  const n = chart.getDataList().length, { realFrom, realTo } = chart.getVisibleRange(), w = chart.getSize('candle_pane', 'main')?.width ?? 0;
  const x = i => chart.convertToPixel({ dataIndex: i }, { paneId: 'candle_pane' }).x;
  let a = Math.max(0, realFrom), b = Math.min(realTo, n) - 1;
  while (a <= b && x(a) < 0) a++;
  while (b >= a && x(b) > w) b--;
  return [a, b];
}

// Обсяг унизу основного графіка, без власної панелі й без впливу на шкалу цін.
K.registerIndicator({
  name: 'TVOL', shortName: tr('Об’єм'), figures: [], calc: d => d.map(k => ({ v: k.volume, up: k.close >= k.open })),
  createTooltipDataSource({ indicator, crosshair }) {
    const r = indicator.result[crosshair.dataIndex ?? indicator.result.length - 1];
    return { name: tr('Об’єм'), calcParamsText: '', features: [], legends: r ? [{ title: { text: '', color: theme.muted }, value: { text: big(r.v), color: tone(r.up) } }] : [] };
  },
  draw({ ctx, chart, indicator, bounding, xAxis }) {
    const { from, to } = chart.getVisibleRange(), [a, b] = onScreen(), r = indicator.result, w = Math.max(1, chart.getBarSpace().gapBar);
    let max = 0;
    for (let i = a; i <= b; i++) max = Math.max(max, r[i]?.v ?? 0);
    if (!max) return true;
    const H = bounding.height * 0.17;
    for (const up of [true, false]) {
      ctx.fillStyle = rgba(up ? theme.up : theme.dn, 0.4);
      for (let i = from; i < to; i++) {
        if (!r[i] || r[i].up !== up) continue;
        const hh = Math.max(1, (r[i].v / max) * H);
        ctx.fillRect(Math.round(xAxis.convertToPixel(i) - w / 2), bounding.height - hh, w, hh);
      }
    }
    return true;
  },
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
function around(ps) {
  const now = chart.getDataList().at(-1)?.close, up = Math.min(...ps.filter(p => p > now)), dn = Math.max(...ps.filter(p => p <= now));
  return [['▲ ', up, false], ['▼ ', dn, true]].filter(([, p]) => Number.isFinite(p)).map(([text, p, good]) => ({ title: { text, color: tone(good) }, value: { text: levelPrice(p), color: theme.muted } }));
}
const note = text => [{ title: '', value: { text, color: theme.muted } }];
K.registerIndicator({
  name: 'TGRID', shortName: 'Fib', figures: [],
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
      ctx.fillStyle = p.c; ctx.fillText(p.text, p.left, p.at + 0.5);
    }
    ctx.restore();
    return true;
  },
});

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
const trendColor = (l, o) => ink(l.d > 0 ? o.up : o.dn);
K.registerIndicator({
  name: 'TREND', shortName: 'Trend', figures: [],
  calc: (list, { calcParams: [o] }) => (list.length && cur.tf ? [trends(list.at(-1).close, o)] : []),
  createTooltipDataSource: ({ indicator: { result: [r] } }) => ({
    name: 'Trend', calcParamsText: '', features: [],
    legends: r?.lines.length ? around(r.lines.map(l => l.now)) : note(!r || r.wait ? '…' : r.bad ? tr('немає даних') : tr('немає ліній')),
  }),
  draw({ ctx, indicator: { result: [r], calcParams: [o] }, bounding: { width: w, height: h }, xAxis, yAxis }) {
    const list = chart.getDataList(), { bar } = chart.getBarSpace(), ms = cur.tf?.ms;
    if (!r?.lines.length || !list.length) return true;
    // координати без округлення: похила лінія з цілих пікселів вийшла б сходинками
    const x0 = xAxis.convertToPixel(0), X = i => x0 + i * bar, right = (w - x0) / bar + 1, range = yAxis.getRange();
    const Y = v => { const q = (yAxis.valueToRealValue(v, { range }) - range.realFrom) / range.realRange; return (yAxis.reverse ? q : 1 - q) * h; };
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
  return { ws: got.ws.map(({ start, marks, now: { t, i, d, tip, end, goal, stop } }, deg) => ({ deg, t, goal, stop, off: o.off.includes(String(deg)), pts: [start, ...marks, ...(t && tip >= 0 ? [{ t, i: tip, d, p: end, open: true }] : [])].map(put) })) };
}
/** Ступені, які видно: приховані й ті, чиї хвилі на екрані вужчі за підпис, не малюємо. */
const wavesSeen = r => { const { bar } = chart.getBarSpace(); return (r?.ws ?? []).filter(({ off, pts }) => !off && (pts.at(-1).at - pts[0].at) * bar >= 10 * (pts.length - 1)); };
/** Остання хвиля ступеня: зі знаком питання, коли вона ще триває. */
export const waveName = ({ t, deg, pts }) => (t ? label(t, deg) + '?' : label(pts.at(-1).t, deg));
K.registerIndicator({
  name: 'WAVE', shortName: 'Elliott', figures: [],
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
    const X = i => xAxis.convertToPixel(i), Y = v => yAxis.convertToPixel(v), all = wavesSeen(r), put = [];
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (o.line) for (const { deg, pts } of all) {
      ctx.strokeStyle = ink(o.cs[deg]); ctx.lineWidth = deg ? 1 : 1.5;
      pts.slice(1).forEach((b, k) => { ctx.setLineDash(b.open ? [4, 4] : []); far(ctx, X(pts[k].at), Y(pts[k].p), X(b.at), Y(b.p), 8); });
    }
    ctx.setLineDash([]); ctx.strokeStyle = rgba(theme.bg, 0.85); ctx.lineWidth = 3; ctx.font = `11px ${FONT}`;
    for (const t of tagList(yAxis, h)) if (t.name) { const half = ctx.measureText(t.name).width / 2 + 6; put.push({ x: w - half, y: t.at, half, tag: true }); } // мітки біля шкали малюються зверху, підписи їх обходять
    for (const { deg, pts } of all) {
      ctx.font = `700 ${13 - deg}px ${FONT}`; ctx.fillStyle = ink(o.cs[deg]);
      for (const m of pts.slice(1)) {
        const text = label(m.t, deg) + (m.open ? '?' : ''), x = X(m.at), side = m.d > 0 !== scale.inv ? -1 : 1, half = ctx.measureText(text).width / 2 + 1;
        if (x < -half || x > w + half) continue;
        for (let k = 0, y = Y(m.p) + side * 11; k < 4 && y > -9 && y < h + 9; k++, y += side * 14) { // над верхом свічки чи під низом; де вже стоїть старший підпис — далі від неї
          if (put.some(p => Math.abs(p.x - x) < p.half + half && Math.abs(p.y - y) < (p.tag ? 16 : 13))) continue;
          ctx.strokeText(text, x, y); ctx.fillText(text, x, y); put.push({ x, y, half });
          break;
        }
      }
    }
    ctx.restore();
    return true;
  },
});
/** Що зараз показує автофібоначчі (GRID), трендові (TREND) чи хвилі (WAVE) і яка ціна — для віконця налаштувань. */
export const autoNow = id => ({ price: chart.getDataList().at(-1)?.close, ...(chart.getIndicators({ id: 'i_' + id })[0]?.result[0] ?? {}) });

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
  if (aim) for (const w of wavesSeen(wave.result[0])) if (w.t) for (const [word, v] of [[tr('ціль'), w.goal], [tr('злам'), w.stop]]) if (v > 0) aims.set(word + v, { v, bg: ink(cs[w.deg]), name: word, ...aims.get(word + v), of: [...(aims.get(word + v)?.of ?? []), label(w.t, w.deg)] });
  for (const { v, bg, name, of } of aims.values()) add(v, { bg, name: `${name} ${of.join(' ')}` });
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
const ROOM = 56, ROOM_GRID = 112; // вільне місце праворуч від останньої свічки; з автофібоначчі там стоять підписи рівнів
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
  chart = K.init(el, { locale: 'uk', formatter: { formatDate, formatExtendText: countdown, formatBigNumber: v => big(+v) }, layout: { barSpaceLimit: LIMIT, yAxis: { gap: { top: GAP[0], bottom: GAP[1] } } } });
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
  onHistory(id => { if (id === cur.id && shown) { fresh++; setIndicators(shown); } });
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
  let x0 = 0, px0 = 1, bar0 = BAR, y0 = 0, k = null;
  ev._processXAxisScrollStartEvent = function (w, e) { x0 = e.x; px0 = Math.max(1, e.pageX); bar0 = store.getBarSpace().bar; return startX.call(this, w, e); };
  ev._processXAxisScrollingEvent = function (w, e) {
    const W = w.getBounding().width, left = Math.max(1, W - e.x) / Math.max(1, W - x0);
    const want = Math.max(min, Math.min(max, bar0 * faster(left, Math.exp(px0 / Math.max(1, e.pageX) - 1))));
    store.zoom(10 * (want / store.getBarSpace().bar - 1), { x: W }, 'main'); // правий край стоїть на місці
    return false;
  };
  ev._processYAxisScaleStartEvent = function (w, e) { y0 = e.y; return startY.call(this, w, e); };
  ev._processYAxisScalingEvent = function (w, e) {
    const H = w.getBounding().height, pad = (H - 1) * 0.2;
    k = (H - y0 + pad) / (Math.max(0, H - e.y) + pad);
    try { return moveY.call(this, w, { ...e, pageY: Math.max(1, e.pageY) }); } finally { k = null; }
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
  // зсунуту руками шкалу бібліотека скидає в автоматичну; переворот має лишити той самий проміжок цін
  const keep = (o.log ?? scale.log) === scale.log && !isAuto() ? { ...axis().getRange() } : null;
  Object.assign(scale, o);
  const [top, bottom] = scale.inv ? [GAP[1], GAP[0]] : GAP;
  chart.overrideYAxis({ paneId: PANE, name: scale.log ? 'logarithm' : 'normal', reverse: scale.inv, gap: { top, bottom } });
  if (keep) { axis().setRange(keep); chart.resize(); }
}

let shown = null, fresh = 0; // fresh міняється з приходом історії: за ним бібліотека бачить, що треба перерахувати
export function setIndicators(state) {
  shown = state;
  const opt = tuned(state.opt), wide = state.GRID && opt.fib.tag ? ROOM_GRID + (opt.fib.src.length > 1 ? 16 : 0) : ROOM; // з кількома таймфреймами підпис починається з таймфрейму
  if (wide !== room) chart.setOffsetRightDistance(room = wide);
  for (const [id, def] of Object.entries(INDS)) {
    const want = state[id], iid = 'i_' + id, paneId = def.main ? PANE : 'p_' + id;
    const have = chart.getIndicators({ id: iid }).length > 0;
    if (!want) { if (have) chart.removeIndicator({ id: iid }); continue; }
    const st = def.colors ? { styles: { lines: (theme.lines?.[id] ?? def.colors).map(color => ({ style: 'solid', smooth: false, size: 1.5, dashedValue: [2, 2], color })) } } : {};
    const params = def.opt ? [...(def.def ? [gridsOf(want)] : []), opt[def.opt], fresh] : def.def && want;
    const conf = { name: def.kl, id: iid, paneId, ...(params ? { calcParams: params } : {}), ...(def.max ? { createTooltipDataSource: maLegend } : {}), ...st };
    if (have) chart.overrideIndicator(conf);
    else {
      chart.createIndicator(conf, true);
      if (!def.main) chart.setPaneOptions({ id: paneId, height: Math.min(120, Math.round(innerHeight * 0.15)), minHeight: 50 });
    }
  }
}
