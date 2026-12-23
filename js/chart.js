// Графік: тема, індикатори, завантаження свічок і живе оновлення.
import { fetchBars, subBars, onReconnect, barEnd, info, tfOf, FeedError } from './data.js';
import { rgba } from './tools.js';

const K = window.klinecharts, PANE = 'candle_pane';
const FONT = '-apple-system, system-ui, Roboto, Arial, sans-serif';
export const UP = '#089981', DN = '#f23645';

export const THEMES = {
  dark: { bg: '#0f0f0f', text: '#dbdbdb', muted: '#8c8c8c', grid: 'rgba(242,242,242,.06)', line: '#2e2e2e', cross: '#8c8c8c', tag: '#363636' },
  light: { bg: '#ffffff', text: '#0f0f0f', muted: '#6a6d78', grid: 'rgba(15,15,15,.06)', line: '#ebebeb', cross: '#9598a1', tag: '#0f0f0f' },
};
let theme = THEMES.dark;

// ------------------------------------------------------------ індикатори

export const INDS = {
  VOL: { name: 'Об’єм', main: true, kl: 'TVOL', def: null },
  MA: { name: 'Ковзна середня (MA)', main: true, kl: 'MA', def: [50, 200], max: 5, colors: ['#2962ff', '#ff9800', '#9c27b0', '#00bcd4', '#e91e63'] },
  EMA: { name: 'Експоненційна середня (EMA)', main: true, kl: 'EMA', def: [21, 55], max: 5, colors: ['#ab47bc', '#26a69a', '#ff7043', '#42a5f5', '#ec407a'] },
  BOLL: { name: 'Смуги Боллінджера', main: true, kl: 'BOLL', def: [20, 2], colors: ['#f23645', '#2962ff', '#089981'] },
  RSI: { name: 'RSI', kl: 'TRSI', def: [14] },
  MACD: { name: 'MACD', kl: 'TMACD', def: [12, 26, 9] },
  STOCH: { name: 'Стохастик', kl: 'TSTOCH', def: [14, 1, 3] },
  ATR: { name: 'ATR', kl: 'TATR', def: [14] },
};

const big = v => (v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(2) + 'K' : v.toFixed(v < 10 ? 2 : 0));

// Обсяг унизу основного графіка, без власної панелі й без впливу на шкалу цін.
K.registerIndicator({
  name: 'TVOL', shortName: 'Об’єм', figures: [], calc: d => d.map(k => ({ v: k.volume, up: k.close >= k.open })),
  createTooltipDataSource({ indicator, crosshair }) {
    const r = indicator.result[crosshair.dataIndex ?? indicator.result.length - 1];
    return { name: 'Об’єм', calcParamsText: '', features: [], legends: r ? [{ title: { text: '', color: theme.muted }, value: { text: big(r.v), color: r.up ? UP : DN } }] : [] };
  },
  draw({ ctx, chart, indicator, bounding, xAxis }) {
    const { from, to } = chart.getVisibleRange(), r = indicator.result, w = Math.max(1, chart.getBarSpace().gapBar);
    let max = 0;
    for (let i = from; i < to; i++) max = Math.max(max, r[i]?.v ?? 0);
    if (!max) return true;
    const H = bounding.height * 0.17;
    for (const up of [true, false]) {
      ctx.fillStyle = rgba(up ? UP : DN, 0.4);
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
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(0, ys[0], bounding.width, ys.at(-1) - ys[0]); }
  ctx.strokeStyle = theme.muted; ctx.lineWidth = 1; ctx.globalAlpha = 0.6; ctx.setLineDash([4, 4]);
  for (const y of ys) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(bounding.width, y); ctx.stroke(); }
  ctx.setLineDash([]); ctx.globalAlpha = 1;
  return false;
};
const ln = (key, title, color) => ({ key, title, type: 'line', styles: () => ({ color }) });

K.registerIndicator({
  name: 'TRSI', shortName: 'RSI', precision: 2, calcParams: [14], figures: [ln('v', '', '#7e57c2')],
  calc(d, { calcParams: [n] }) {
    const ch = d.map((k, i) => (i ? k.close - d[i - 1].close : null));
    const g = rma(ch.map(c => (c === null ? null : Math.max(c, 0))), n), l = rma(ch.map(c => (c === null ? null : Math.max(-c, 0))), n);
    return rows(d.length, { v: g.map((x, i) => (x === null ? null : l[i] === 0 ? 100 : 100 - 100 / (1 + x / l[i]))) });
  },
  draw: bands([70, 30], 'rgba(126,87,194,.08)'),
});
K.registerIndicator({
  name: 'TMACD', shortName: 'MACD', series: 'price', calcParams: [12, 26, 9],
  figures: [
    {
      key: 'h', title: '', type: 'bar', baseValue: 0,
      styles({ data: { prev, current } }) {
        const h = current?.h ?? 0, grow = h >= (prev?.h ?? 0);
        const color = h >= 0 ? (grow ? '#26a69a' : '#b2dfdb') : grow ? '#ffcdd2' : '#ff5252';
        return { style: 'fill', color, borderColor: color };
      },
    }, ln('m', '', '#2962ff'), ln('s', '', '#ff6d00'),
  ],
  calc(d, { calcParams: [f, s, n] }) {
    const c = d.map(k => k.close), a = ema(c, f), b = ema(c, s);
    const m = a.map((x, i) => (x === null || b[i] === null ? null : x - b[i])), sig = ema(m, n);
    return rows(d.length, { m, s: sig, h: m.map((x, i) => (x === null || sig[i] === null ? null : x - sig[i])) });
  },
});
K.registerIndicator({
  name: 'TSTOCH', shortName: 'Stoch', precision: 2, calcParams: [14, 1, 3], figures: [ln('k', '', '#2962ff'), ln('d', '', '#ff6d00')],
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
  name: 'TATR', shortName: 'ATR', series: 'price', calcParams: [14], figures: [ln('v', '', '#b22833')],
  calc: (d, { calcParams: [n] }) => rows(d.length, { v: rma(d.map((k, i) => (i ? Math.max(k.high - k.low, Math.abs(k.high - d[i - 1].close), Math.abs(k.low - d[i - 1].close)) : k.high - k.low)), n) }),
});

// ------------------------------------------------------------------ стиль

const txt = (o = {}) => ({ family: FONT, weight: 'normal', size: 11, ...o });
function styles(t, type) {
  const tag = { ...txt(), color: '#fff', backgroundColor: t.tag, borderColor: t.tag, borderSize: 0, borderRadius: 2 };
  const axis = { axisLine: { color: t.line }, tickLine: { show: false }, tickText: txt({ color: t.muted, marginStart: 6, marginEnd: 6 }) };
  return {
    grid: { horizontal: { style: 'solid', color: t.grid }, vertical: { style: 'solid', color: t.grid } },
    candle: {
      type,
      bar: { upColor: UP, downColor: DN, noChangeColor: UP, upBorderColor: UP, downBorderColor: DN, noChangeBorderColor: UP, upWickColor: UP, downWickColor: DN, noChangeWickColor: UP },
      area: { lineColor: '#2962ff', lineSize: 2, backgroundColor: [{ offset: 0, color: 'rgba(41,98,255,.02)' }, { offset: 1, color: 'rgba(41,98,255,.25)' }], point: { animation: false, color: '#2962ff' } },
      priceMark: {
        high: { ...txt({}), color: t.muted, textSize: 11, textFamily: FONT }, low: { color: t.muted, textSize: 11, textFamily: FONT },
        last: {
          upColor: UP, downColor: DN, noChangeColor: UP, line: { style: 'dashed', dashedValue: [2, 3] }, text: { ...txt({ size: 12 }), color: '#fff' },
          extendTexts: [{ show: true, style: 'fill', updateInterval: 1000, position: 'below_price', ...txt(), color: '#fff', paddingLeft: 4, paddingRight: 4, paddingTop: 1, paddingBottom: 4, borderStyle: 'solid', borderSize: 0, borderColor: 'transparent', borderDashedValue: [2, 2], borderRadius: 2, backgroundColor: null }],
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
  const color = k.close >= k.open ? UP : DN;
  const f = (t, v) => ({ title: { text: t + ' ', color: theme.muted }, value: { text: num(v, p), color } });
  return [f('В', k.open), f('Мкс', k.high), f('Мін', k.low), f('З', k.close),
    { title: '', value: { text: `${ch >= 0 ? '+' : '−'}${num(Math.abs(ch), p)} (${ch >= 0 ? '+' : '−'}${Math.abs((ch / base) * 100).toFixed(2)}%)`, color: ch >= 0 ? UP : DN } }];
}

// -------------------------------------------------------------- життєвий цикл

let chart, hooks;
export const cur = { id: null, tf: null };
let token = 0, quiet = false, ready = null, push = null, off = null, loadedAt = 0, retry = null;

const pad = n => String(n).padStart(2, '0');
function countdown({ data }) {
  if (!cur.tf) return '';
  let s = Math.floor((barEnd(data.timestamp, cur.tf) - Date.now()) / 1000);
  if (s < 0) return '';
  if (s >= 86400) return `${Math.floor(s / 86400)}д ${Math.floor((s % 86400) / 3600)}г`;
  return (s >= 3600 ? pad(Math.floor(s / 3600)) + ':' : '') + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
}
const DF = {};
function when(ts, opt) {
  const tz = chart.getTimezone(), k = tz + JSON.stringify(opt);
  return (DF[k] ??= new Intl.DateTimeFormat('uk', { timeZone: tz, ...opt })).format(ts).replace(/\s?р\.$/, '').replace('.', '');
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

export function create(el, h) {
  hooks = h;
  K.registerLocale('uk', { time: '', open: '', high: '', low: '', close: '', volume: '', change: '', turnover: '', second: 'с', minute: 'хв', hour: 'г', day: 'Д', week: 'Т', month: 'М', year: 'Р' });
  chart = K.init(el, { locale: 'uk', formatter: { formatDate, formatExtendText: countdown, formatBigNumber: v => big(+v) }, layout: { barSpaceLimit: { min: 1, max: 60 }, yAxis: { gap: { top: 0.18, bottom: 0.2 } } } });
  chart.setBarSpace(7);
  chart.setOffsetRightDistance(56);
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
  onReconnect(() => { if (Date.now() - loadedAt > 3000) catchUp(); });
  return chart;
}

function onBar(b) {
  const last = chart.getDataList().at(-1);
  if (!push || !last || b.timestamp < last.timestamp) return;
  push(b);
  hooks.tick?.(b);
}

/** Відкрити символ/таймфрейм. Старий графік стоїть, доки не прийдуть нові свічки. */
export async function show(id, tfId) {
  const tk = ++token, tf = tfOf(tfId), same = cur.id === id;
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
  // денні й довші свічки відкриваються о 00:00 UTC — підписуємо їх датою UTC
  chart.setTimezone(tf.ms >= 86400e3 ? 'UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone);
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
      const r = g.r, d = ((e.y - g.y0) / widget.getBounding().height) * r.realRange;
      const realFrom = r.realFrom + d, realTo = r.realTo + d, p = { range: r };
      const from = y.realValueToValue(realFrom, p), to = y.realValueToValue(realTo, p);
      const displayFrom = y.realValueToDisplayValue(realFrom, p), displayTo = y.realValueToDisplayValue(realTo, p);
      y.setRange({ from, to, range: to - from, realFrom, realTo, realRange: realTo - realFrom, displayFrom, displayTo, displayRange: displayTo - displayFrom });
    }
    this._chart.getChartStore().scroll(dx);
  };
}

export function setTheme(name, type) {
  theme = THEMES[name];
  chart.setStyles(styles(theme, type));
}
export const setLog = on => chart.overrideYAxis({ paneId: PANE, name: on ? 'logarithm' : 'normal' });

export function setIndicators(state) {
  for (const [id, def] of Object.entries(INDS)) {
    const want = state[id], iid = 'i_' + id, paneId = def.main ? PANE : 'p_' + id;
    const have = chart.getIndicators({ id: iid }).length > 0;
    if (!want) { if (have) chart.removeIndicator({ id: iid }); continue; }
    const st = def.colors ? { styles: { lines: def.colors.map(color => ({ style: 'solid', smooth: false, size: 1.5, dashedValue: [2, 2], color })) } } : {};
    const conf = { name: def.kl, id: iid, paneId, ...(def.def ? { calcParams: want } : {}), ...st };
    if (have) chart.overrideIndicator(conf);
    else {
      chart.createIndicator(conf, true);
      if (!def.main) chart.setPaneOptions({ id: paneId, height: Math.min(120, Math.round(innerHeight * 0.15)), minHeight: 50 });
    }
  }
}
