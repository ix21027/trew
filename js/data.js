// Дані бірж: свічки, живі потоки, списки символів. Усе — напряму з браузера.
import { load, save } from './store.js';
import { tr } from './i18n.js';

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;

export const TFS = [
  { id: '1m', ms: MIN, period: ['minute', 1], bn: '1m', by: '1', ok: '1m', g: tr('Хвилини') },
  { id: '3m', ms: 3 * MIN, period: ['minute', 3], bn: '3m', by: '3', ok: '3m', g: tr('Хвилини') },
  { id: '5m', ms: 5 * MIN, period: ['minute', 5], bn: '5m', by: '5', ok: '5m', g: tr('Хвилини') },
  { id: '15m', ms: 15 * MIN, period: ['minute', 15], bn: '15m', by: '15', ok: '15m', g: tr('Хвилини') },
  { id: '30m', ms: 30 * MIN, period: ['minute', 30], bn: '30m', by: '30', ok: '30m', g: tr('Хвилини') },
  { id: '1h', ms: HOUR, period: ['hour', 1], bn: '1h', by: '60', ok: '1H', g: tr('Години') },
  { id: '2h', ms: 2 * HOUR, period: ['hour', 2], bn: '2h', by: '120', ok: '2H', g: tr('Години') },
  { id: '4h', ms: 4 * HOUR, period: ['hour', 4], bn: '4h', by: '240', ok: '4H', g: tr('Години') },
  { id: '6h', ms: 6 * HOUR, period: ['hour', 6], bn: '6h', by: '360', ok: '6Hutc', g: tr('Години') },
  { id: '12h', ms: 12 * HOUR, period: ['hour', 12], bn: '12h', by: '720', ok: '12Hutc', g: tr('Години') },
  { id: '1D', ms: DAY, period: ['day', 1], bn: '1d', by: 'D', ok: '1Dutc', g: tr('Дні') },
  { id: '1W', ms: 7 * DAY, period: ['week', 1], bn: '1w', by: 'W', ok: '1Wutc', g: tr('Дні') },
  { id: '1M', ms: 30 * DAY, period: ['month', 1], bn: '1M', by: 'M', ok: '1Mutc', g: tr('Дні') },
];

// Свій інтервал: біржі дають лише стандартні, тому решту складаємо з менших свічок.
export const UNITS = {
  m: { t: tr('хв'), name: tr('хвилин'), ms: MIN, max: 1440, p: 'minute' }, h: { t: tr('г'), name: tr('годин'), ms: HOUR, max: 24, p: 'hour' },
  D: { t: tr('Д'), name: tr('днів'), ms: DAY, max: 365, p: 'day' }, W: { t: tr('Т'), name: tr('тижнів'), ms: 7 * DAY, max: 52, p: 'week' }, M: { t: tr('М'), name: tr('місяців'), ms: 30 * DAY, max: 12, p: 'month' },
};
for (const t of TFS) t.label = t.id.slice(0, -1) + UNITS[t.id.at(-1)].t;
const made = new Map();
function makeTf(id) {
  const [, d, u] = /^([1-9]\d{0,3})([mhDWM])$/.exec(id) ?? [], n = +d, U = UNITS[u];
  if (!U || n > U.max) return null;
  if (u === 'm' && n % 60 === 0) return tfOf(n / 60 + 'h'); // 120 хвилин — це 2г
  if (u === 'h' && n === 24) return tfOf('1D');
  const ms = n * U.ms, base = ms < DAY && 'mh'.includes(u) ? TFS.filter(t => ms % t.ms === 0).at(-1) : tfOf('1' + u);
  return { id, label: n + U.t, ms, period: [U.p, n], base, n: Math.round(ms / base.ms) };
}
export function tfOf(id) {
  const t = TFS.find(x => x.id === id);
  if (t) return t;
  if (!made.has(id)) made.set(id, makeTf(String(id)));
  return made.get(id) ?? TFS[5];
}
// 3 і 5 днів має не кожна біржа, тож складаємо їх із денних однаково для всіх
TFS.splice(TFS.findIndex(t => t.id === '1W'), 0, ...['3D', '5D'].map(id => ({ ...makeTf(id), g: tfOf('1D').g })));

export const customTfs = () => { const a = load('tfs', []); return (Array.isArray(a) ? a : []).map(x => tfOf(x?.id)).filter((t, i, all) => t.base && !t.g && all.indexOf(t) === i).sort((a, b) => a.ms - b.ms); };
export const allTfs = () => [...TFS, ...customTfs()].sort((a, b) => a.ms - b.ms);
/** Повертає таймфрейм або null, якщо такого інтервалу не буває. */
export function addTf(n, u) {
  if (!Number.isInteger(n) || n < 1 || n > UNITS[u].max) return null;
  const t = tfOf(n + u);
  if (t.base && !t.g) save('tfs', [...customTfs().filter(x => x !== t), t].map(x => ({ id: x.id })));
  return t;
}
export const removeTf = id => save('tfs', customTfs().filter(t => t.id !== id).map(t => ({ id: t.id })));

const jan1 = y => Date.UTC(y, 0, 1);
const monday1 = y => { const j = jan1(y); return j + ((8 - new Date(j).getUTCDay()) % 7) * DAY; };
/** Початок складеної свічки. Як у TradingView: до доби — від 00:00 UTC, довші — від початку року. */
function bucket(t, tf) {
  const day = Math.floor(t / DAY) * DAY, d = new Date(t), y = d.getUTCFullYear(), step = from => from + Math.floor((t - from) / tf.ms) * tf.ms;
  if (tf.base.ms < DAY) return step(day);
  const unit = tf.unit ?? tf.base.id, months = tf.months ?? tf.n;
  if (unit === '1D') return step(jan1(y));
  if (unit === '1W') { // рік — за понеділком: перші дні січня належать ще грудневому тижню
    const mon = day - ((new Date(day).getUTCDay() + 6) % 7) * DAY, from = monday1(new Date(mon).getUTCFullYear());
    return from + Math.floor((mon - from) / tf.ms) * tf.ms;
  }
  return Date.UTC(y, Math.floor(d.getUTCMonth() / months) * months, 1);
}
/** Bitstamp не віддає тижнів і місяців, тож для нього вони складаються з днів. */
function feedTf(id, tf) {
  const unit = (tf.base ?? tf).id;
  return id.startsWith('bt:') && (unit === '1W' || unit === '1M') ? { ...tf, base: tfOf('1D'), n: Math.round(tf.ms / DAY), unit, months: tf.n ?? 1 } : tf;
}
/** Кінець свічки (для відліку до закриття). */
export function barEnd(ts, tf) {
  const d = new Date(ts), y = d.getUTCFullYear(), u = (tf.base ?? tf).id;
  if (u === '1M') return Math.min(Date.UTC(y, d.getUTCMonth() + (tf.n ?? 1), 1), jan1(y + 1));
  if (!tf.base) return ts + tf.ms;
  return Math.min(ts + tf.ms, u === '1D' ? jan1(y + 1) : u === '1W' ? monday1(y + 1) : Math.floor(ts / DAY) * DAY + DAY);
}
function glue(bars, tf) {
  const out = [];
  for (const k of bars) {
    const t = bucket(k.timestamp, tf), o = out.at(-1);
    if (o?.timestamp !== t) { out.push({ ...k, timestamp: t }); continue; }
    o.high = Math.max(o.high, k.high); o.low = Math.min(o.low, k.low); o.close = k.close; o.volume += k.volume;
    if (k.buy !== undefined) o.buy += k.buy;
  }
  return out;
}

// ---------------------------------------------------------------- символи

export const EX = {
  bf: { name: 'Binance', kind: tr('ф’ючерс'), perp: true, fam: 'bn', alt: 'by' },
  bn: { name: 'Binance', kind: tr('спот'), perp: false, fam: 'bn', alt: 'bs' },
  by: { name: 'Bybit', kind: tr('ф’ючерс'), perp: true, fam: 'by', alt: 'bf' },
  bs: { name: 'Bybit', kind: tr('спот'), perp: false, fam: 'by', alt: 'bn' },
  ok: { name: 'OKX', kind: tr('ф’ючерс'), perp: true, fam: 'ok', alt: 'bf' },
  os: { name: 'OKX', kind: tr('спот'), perp: false, fam: 'ok', alt: 'bn' },
  bt: { name: 'Bitstamp', kind: tr('спот'), perp: false, fam: 'bt', alt: 'bn' },
};
const ID_RE = /^(bf|bn|by|bs|ok|os|bt):[A-Z0-9\-_.一-鿿]{2,40}$/u;
export const validId = id => typeof id === 'string' && ID_RE.test(id);

// Біржові тикери нафти нічого не кажуть самі: назва для рядка й слова, за якими її шукають.
const OIL = { CL: { name: 'WTI', words: ['WTI', 'USOIL', 'OIL', 'CRUDE', 'НАФТА'] }, BZ: { name: 'Brent', words: ['BRENT', 'UKOIL', 'OIL', 'CRUDE', 'НАФТА'] } };

const QUOTES = /^(.+?)(USDT|USDC|FDUSD|TUSD|BUSD|USDE|USD1|USD|EUR|TRY|BRL|JPY|UAH|BTC|ETH|BNB|DAI)$/;

export function info(id) {
  const ex = id.slice(0, 2), sym = id.slice(3), e = EX[ex];
  let base, quote;
  if (e.fam === 'ok' || e.fam === 'bt') [base, quote] = sym.split('-');
  else if (sym.endsWith('PERP')) [base, quote] = [sym.slice(0, -4), 'USDC'];
  else { const m = QUOTES.exec(sym); [base, quote] = m ? [m[1], m[2]] : [sym, '']; }
  return { id, ex, sym, base, quote, ticker: base + quote + (e.perp ? '.P' : ''), exName: e.name, kind: e.kind, oil: e.perp ? OIL[base] : undefined };
}

/** Той самий інструмент на іншій біржі. */
export function altId(id) {
  const s = info(id), ex = EX[s.ex].alt;
  return `${ex}:${s.base}${!s.quote || (s.ex === 'bt' && s.quote === 'USD') ? 'USDT' : s.quote}`; // за долари на Binance не торгують
}

// ------------------------------------------------------------------ REST

export class FeedError extends Error {}

async function getJson(url) {
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(9000) }); }
  catch (e) { throw new FeedError(navigator.onLine === false ? 'offline' : 'network'); }
  if (!r.ok) {
    // 4xx від біржі на неіснуючий символ теж приходить сюди
    throw new FeedError(r.status === 451 || r.status === 403 ? 'blocked' : r.status === 429 || r.status === 418 ? 'limit' : r.status === 400 || r.status === 404 ? 'symbol' : 'http');
  }
  return r.json();
}

// Для мереж, де api.binance.com закрито, є офіційне дзеркало публічних даних спота.
const BN_HOSTS = ['https://api.binance.com', 'https://data-api.binance.vision'];
let bnHost = 0;
async function bnSpot(path) {
  try { return await getJson(BN_HOSTS[bnHost] + path); }
  catch (e) {
    if (!['network', 'blocked'].includes(e.message)) throw e;
    const other = 1 - bnHost, j = await getJson(BN_HOSTS[other] + path);
    bnHost = other;
    return j;
  }
}
async function byGet(path) {
  const j = await getJson('https://api.bybit.com' + path);
  if (j.retCode !== 0) throw new FeedError(j.retCode === 10001 ? 'symbol' : j.retCode === 10006 ? 'limit' : 'http');
  return j.result.list;
}
async function okGet(path) {
  const j = await getJson('https://www.okx.com' + path);
  if (j.code !== '0') throw new FeedError(j.code === '51001' ? 'symbol' : j.code === '50011' ? 'limit' : 'http');
  return j.data;
}

const btSym = sym => sym.replace('-', '').toLowerCase();
/** Свічки Bitstamp без обсягу теж приходять, тож пропусків нема. end у них включний і в секундах. */
async function btGet(sym, step, limit, end) {
  const j = await getJson(`https://www.bitstamp.net/api/v2/ohlc/${btSym(sym)}/?step=${step}&limit=${limit}` + (end ? `&end=${Math.floor((end - 1) / 1000)}` : ''));
  if (!j.data) throw new FeedError('http');
  return j.data.ohlc.map(k => [k.timestamp * 1000, k.open, k.high, k.low, k.close, k.volume]);
}

const decs = s => { const m = /\.(\d*?)0*$/.exec(s); return m ? m[1].length : 0; };
/** buy — скільки з обсягу купили ринковими ордерами; знає це лише Binance. */
const mk = (t, o, h, l, c, v, buy) => ({ timestamp: +t, open: +o, high: +h, low: +l, close: +c, volume: +v, ...(buy === undefined ? {} : { buy: +buy }) });

/** Свічки за зростанням часу; `end` — лише старші за цей час, `aside` — не для відкритого графіка. */
export const fetchBars = (id, t, opt) => { const tf = feedTf(id, t); return tf.base ? fetchGlued(id, tf, opt) : fetchNative(id, tf, opt); };

let tail = null; // малі свічки, з яких зараз складається остання велика
const tailKey = (id, tf) => id + '|' + tf.id;
async function fetchGlued(id, tf, { end = null, limit = 1000, aside = false } = {}) {
  const b = tf.base, P = EX[info(id).ex].fam === 'ok' ? 300 : 1000, want = (Math.min(limit, 500) + 1) * tf.n, size = Math.min(P, want);
  const pages = b.ms > DAY ? 1 : Math.min(8, Math.ceil(want / P));
  const top = end ?? (Math.floor(Date.now() / b.ms) + 1) * b.ms;
  const got = await Promise.allSettled(Array.from({ length: pages }, (_, i) => fetchNative(id, b, { end: i || end ? top - i * size * b.ms : null, limit: size })));
  if (got[0].status === 'rejected') throw got[0].reason;
  const all = new Map();
  let more = false, prec = 0;
  for (const g of got) {
    if (g.status === 'rejected') { more = true; break; } // старіше дотягнеться при гортанні
    g.value.bars.forEach(k => all.set(k.timestamp, k));
    prec = Math.max(prec, g.value.prec); more = g.value.more;
    if (!more) break;
  }
  const small = [...all.values()].sort((x, y) => x.timestamp - y.timestamp), bars = glue(small, tf);
  if (more && bars.length > 1 && small[0].timestamp !== bars[0].timestamp) bars.shift(); // найстаріша ще неповна
  if (!end && !aside && bars.length) { const at = bars.at(-1).timestamp; tail = { key: tailKey(id, tf), at, map: new Map(small.filter(k => k.timestamp >= at).map(k => [k.timestamp, k])) }; }
  return { bars, prec, more };
}

async function fetchNative(id, tf, { end = null, limit = 1000 } = {}) {
  const { ex, sym } = info(id);
  let raw, full;
  if (ex === 'bn' || ex === 'bf') {
    full = limit;
    const q = `symbol=${sym}&interval=${tf.bn}&limit=${limit}` + (end ? `&endTime=${end - 1}` : '');
    raw = ex === 'bn' ? await bnSpot('/api/v3/klines?' + q) : await getJson('https://fapi.binance.com/fapi/v1/klines?' + q);
    raw = raw.map(k => [...k.slice(0, 6), k[9]]);
  } else if (ex === 'by' || ex === 'bs') {
    full = limit;
    raw = await byGet(`/v5/market/kline?category=${ex === 'by' ? 'linear' : 'spot'}&symbol=${sym}&interval=${tf.by}&limit=${limit}` + (end ? `&end=${end - 1}` : ''));
    raw = raw.map(k => k.slice(0, 6)).reverse();
  } else if (ex === 'bt') {
    full = limit;
    raw = await btGet(sym, tf.ms / 1000, limit, end);
  } else {
    full = Math.min(limit, 300);
    const q = `instId=${sym}&bar=${tf.ok}&limit=${full}` + (end ? `&after=${end}` : '');
    raw = await okGet('/api/v5/market/candles?' + q);
    if (end && raw.length < full) raw = await okGet('/api/v5/market/history-candles?' + q);
    raw = raw.map(k => [k[0], k[1], k[2], k[3], k[4], k[6]]).reverse();
  }
  if (end) raw = raw.filter(k => +k[0] < end);
  let prec = 0;
  for (const k of raw.slice(-300)) for (let i = 1; i < 5; i++) prec = Math.max(prec, decs(k[i]));
  return { bars: raw.map(k => mk(...k)), prec: Math.min(prec, 12), more: raw.length >= full * 0.9 };
}

/**
 * Свічки проміжку [from, to) найменшим рідним інтервалом, який вкладається в ліміт, — для профілю обсягу.
 * Так POC не залежить від відкритого таймфрейму. Недозавантажений проміжок — помилка, а не тихо інший профіль.
 */
export async function fetchRange(id, from, to) {
  const P = EX[info(id).ex].fam === 'ok' ? 300 : 1000, steps = ['1m', '5m', '15m', '30m', '1h', '4h', '1D'].map(tfOf); // ряд TradingView
  to = Math.min(to, Date.now());
  const tf = steps.find(t => (to - from) / t.ms < P * 5) ?? steps.at(-1), top = Math.ceil(to / tf.ms) * tf.ms;
  const want = Math.ceil((top - from) / tf.ms) + 1, pages = Math.ceil(want / P), all = new Map();
  const got = await Promise.all(Array.from({ length: pages }, (_, i) => fetchNative(id, tf, { end: top - i * P * tf.ms, limit: Math.max(2, Math.min(P, want - i * P)) })));
  for (const g of got) for (const k of g.bars) if (k.timestamp >= from && k.timestamp < to) all.set(k.timestamp, k);
  return { tf: tf.id, bars: [...all.values()].sort((a, b) => a.timestamp - b.timestamp) };
}

/** Одноразова ціна — для рядків списку, по яких потік мовчить. */
export async function fetchQuote(id) {
  const { ex, sym } = info(id);
  if (ex === 'bn' || ex === 'bf') {
    const j = ex === 'bn' ? await bnSpot('/api/v3/ticker/24hr?symbol=' + sym) : await getJson('https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=' + sym);
    return { p: j.lastPrice, o: +j.openPrice };
  }
  if (ex === 'by' || ex === 'bs') {
    const [j] = await byGet(`/v5/market/tickers?category=${ex === 'by' ? 'linear' : 'spot'}&symbol=${sym}`);
    return { p: j.lastPrice, o: +j.prevPrice24h };
  }
  if (ex === 'bt') { // тикер Bitstamp стороннім сторінкам закрито: беремо хвилинні свічки, теперішню й добу тому
    const [now, was] = await Promise.all([btGet(sym, 60, 1), btGet(sym, 60, 1, Date.now() - DAY)]);
    if (!now.length) throw new FeedError('symbol');
    return { p: now[0][4], o: +(was[0]?.[1] ?? 0) };
  }
  const [j] = await okGet('/api/v5/market/ticker?instId=' + sym);
  return { p: j.last, o: +j.open24h };
}

// ------------------------------------------ відкритий інтерес і фандинг

const OI_STEP = { bf: { '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '2h': '2h', '4h': '4h', '6h': '6h', '12h': '12h', '1D': '1d' }, by: { '5m': '5min', '15m': '15min', '30m': '30min', '1h': '1h', '4h': '4h', '1D': '1d' } };
/** Крок записів інтересу для таймфрейму: найбільший, на якому кінець кожної свічки — запис. null — біржа історії не дає. */
export const oiStep = (id, tf) => { const all = OI_STEP[info(id).ex]; return all ? Object.keys(all).map(tfOf).filter(t => tf.ms % t.ms === 0).at(-1) ?? tfOf('5m') : null; };
/** Скільки часу назад біржа пам’ятає інтерес: Binance — місяць, старіше — помилка. */
export const oiFloor = id => (info(id).ex === 'bf' ? Date.now() - 30 * DAY + HOUR : 0);
const minute = t => Math.round(+t / MIN) * MIN; // виплата о 08:00 записана на мілісекунду пізніше
/** Записи [час, скільки монет у відкритих контрактах] за зростанням, не пізніші за end. */
export async function fetchOi(id, step, { end = null, limit = 500 } = {}) {
  const { ex, sym } = info(id), p = OI_STEP[ex][step.id];
  if (ex === 'bf') return (await getJson(`https://fapi.binance.com/futures/data/openInterestHist?symbol=${sym}&period=${p}&limit=${limit}` + (end ? `&endTime=${end}` : ''))).map(x => [x.timestamp, +x.sumOpenInterest]);
  return (await byGet(`/v5/market/open-interest?category=linear&symbol=${sym}&intervalTime=${p}&limit=${Math.min(limit, 200)}` + (end ? `&endTime=${end}` : ''))).map(x => [+x.timestamp, +(x.singleOpenInterest ?? x.openInterest)]).reverse(); // openInterest у Bybit рахує обидві сторони угоди
}
/** Виплати [час, ставка] за зростанням, не пізніші за end. */
export async function fetchFunding(id, { end = null } = {}) {
  const { ex, sym } = info(id);
  if (ex === 'bf') return (await getJson(`https://fapi.binance.com/fapi/v1/fundingRate?symbol=${sym}&limit=1000` + (end ? `&endTime=${end}` : ''))).map(x => [minute(x.fundingTime), +x.fundingRate]);
  return (await byGet(`/v5/market/funding/history?category=linear&symbol=${sym}&limit=200` + (end ? `&endTime=${end}` : ''))).map(x => [minute(x.fundingRateTimestamp), +x.fundingRate]).reverse();
}
/** Що зараз: інтерес, ставка найближчої виплати і її час. */
export async function fetchOiNow(id) {
  const { ex, sym } = info(id);
  if (ex === 'bf') {
    const [o, f] = await Promise.all([getJson('https://fapi.binance.com/fapi/v1/openInterest?symbol=' + sym), getJson('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=' + sym)]);
    return { oi: +o.openInterest, rate: +f.lastFundingRate, next: +f.nextFundingTime };
  }
  const [x] = await byGet('/v5/market/tickers?category=linear&symbol=' + sym);
  return { oi: +(x.singleOpenInterest ?? x.openInterest), rate: +x.fundingRate, next: +x.nextFundingTime };
}

// ------------------------------------------------------------- WebSocket

class Sock {
  constructor(urls, proto) {
    Object.assign(this, { urls, proto, ui: 0, ws: null, subs: new Map(), have: new Set(), tries: 0, last: 0, opens: 0 });
    this.openFns = new Set();
    setInterval(() => this.tick(), 5000);
  }
  sub(ch, fn) {
    let set = this.subs.get(ch);
    if (!set) this.subs.set(ch, set = new Set());
    set.add(fn);
    this.flushSoon();
    return () => {
      set.delete(fn);
      if (!set.size && this.subs.get(ch) === set) this.subs.delete(ch);
      this.flushSoon();
    };
  }
  onOpen(fn) { this.openFns.add(fn); }
  flushSoon() { this.ft ??= setTimeout(() => { this.ft = null; this.flush(); }, 60); }
  flush() {
    if (!this.subs.size) { this.idle ??= setTimeout(() => this.close(), 8000); }
    else { clearTimeout(this.idle); this.idle = null; if (!this.ws) this.connect(); }
    if (this.ws?.readyState !== 1) return;
    const add = [...this.subs.keys()].filter(c => !this.have.has(c));
    const del = [...this.have].filter(c => !this.subs.has(c));
    const size = this.proto.batch ?? 10; // Bybit spot приймає не більше 10 каналів за одну команду, Bitstamp — один
    for (const [list, on] of [[del, false], [add, true]])
      for (let i = 0; i < list.length; i += size) this.ws.send(JSON.stringify(this.proto.cmd(list.slice(i, i + size), on)));
    del.forEach(c => this.have.delete(c));
    add.forEach(c => this.have.add(c));
  }
  connect() {
    clearTimeout(this.rt); this.rt = null;
    let opened = false;
    const ws = this.ws = new WebSocket(this.urls[this.ui]);
    this.have.clear();
    this.last = Date.now();
    ws.onopen = () => {
      if (ws !== this.ws) return;
      opened = true; this.tries = 0; this.last = Date.now(); this.opens++;
      this.flush();
      this.openFns.forEach(f => f());
    };
    ws.onmessage = e => {
      if (ws !== this.ws) return;
      this.last = Date.now();
      let m; try { m = JSON.parse(e.data); } catch { return; }
      const hit = this.proto.route(m);
      if (hit) this.subs.get(hit[0])?.forEach(f => f(hit[1]));
    };
    ws.onclose = () => {
      if (ws !== this.ws) return;
      this.ws = null; this.have.clear();
      if (!opened) this.ui = (this.ui + 1) % this.urls.length;
      if (this.subs.size) this.rt = setTimeout(() => this.connect(), Math.min(15000, 500 * 2 ** this.tries++));
    };
  }
  close() {
    clearTimeout(this.idle); this.idle = null;
    const ws = this.ws; this.ws = null; this.have.clear();
    if (ws) { ws.onclose = null; ws.close(); }
  }
  /** Після сну телефона сокет буває «відкритим», але мертвим. */
  revive() {
    if (!this.subs.size) return;
    if (this.ws?.readyState === 1 && Date.now() - this.last < 6000) return;
    this.close(); this.tries = 0; this.connect();
  }
  tick() {
    if (this.ws?.readyState === 1) {
      if (Date.now() - this.last > 45000) { this.close(); if (this.subs.size) this.connect(); }
      else if ((this.beat = (this.beat ?? 0) + 1) % 4 === 0) this.ws.send(this.proto.ping);
    } else if (this.ws?.readyState === 0 && Date.now() - this.last > 10000) {
      const ws = this.ws; ws.onclose(); ws.onclose = null; ws.close();
    }
  }
}

const bnProto = {
  cmd: (chs, on) => ({ method: on ? 'SUBSCRIBE' : 'UNSUBSCRIBE', params: chs, id: Date.now() % 1e9 }),
  route: m => m.stream && [m.stream, m.data],
  ping: '{"method":"LIST_SUBSCRIPTIONS","id":7}',
};
const byProto = {
  cmd: (chs, on) => ({ op: on ? 'subscribe' : 'unsubscribe', args: chs }),
  route: m => m.topic && [m.topic, m.data],
  ping: '{"op":"ping"}',
};
const okProto = {
  cmd: (chs, on) => ({ op: on ? 'subscribe' : 'unsubscribe', args: chs.map(c => { const [channel, instId] = c.split('|'); return { channel, instId }; }) }),
  route: m => m.arg && m.data && [m.arg.channel + '|' + m.arg.instId, m.data],
  ping: 'ping',
};
const btProto = {
  batch: 1,
  cmd: ([channel], on) => ({ event: on ? 'bts:subscribe' : 'bts:unsubscribe', data: { channel } }),
  route: m => m.event === 'trade' && [m.channel, m.data],
  ping: '{"event":"bts:heartbeat"}',
};
const S = {
  bn: new Sock(['wss://stream.binance.com/stream', 'wss://data-stream.binance.vision/stream'], bnProto),
  bf: new Sock(['wss://fstream.binance.com/market/stream'], bnProto),
  by: new Sock(['wss://stream.bybit.com/v5/public/linear'], byProto),
  bs: new Sock(['wss://stream.bybit.com/v5/public/spot'], byProto),
  okc: new Sock(['wss://ws.okx.com/ws/v5/business'], okProto),
  okt: new Sock(['wss://ws.okx.com/ws/v5/public'], okProto),
  bt: new Sock(['wss://ws.bitstamp.net'], btProto),
};
export const reviveAll = () => Object.values(S).forEach(s => s.revive());
export const onReconnect = fn => Object.values(S).forEach(s => s.onOpen(fn));

/**
 * Живих свічок Bitstamp не шле, лише угоди: останню свічку ведемо самі й що 10 с звіряємо з біржею.
 * Після сну чи обриву угод бракує, тому на застарілій свічці нічого не малюємо, доки не прийде звірена.
 */
function btBars(id, tf, cb) {
  let bar = null, synced = 0, tried = 0, off = false, last = [];
  const add = (t, p, v) => {
    const at = Math.floor(t / tf.ms) * tf.ms;
    if (at < bar.timestamp) return;
    const b = at > bar.timestamp ? mk(at, p, p, p, p, 0) : bar;
    bar = { ...b, high: Math.max(b.high, p), low: Math.min(b.low, p), close: p, volume: b.volume + v };
  };
  const sync = async () => {
    const t0 = Date.now();
    if (document.hidden || t0 - tried < 3000) return;
    tried = t0;
    try {
      const { bars } = await fetchNative(id, tf, { limit: 2 }), k = bars.at(-1);
      if (off || !k) return;
      if (Date.now() - synced > 15000 || k.timestamp >= bar.timestamp) {
        bar = k;
        last.filter(x => x.at > t0 - 3000).forEach(x => add(x.t, x.p, 0)); // відповідь могла відстати від потоку: ціна свіжіша, обсяг — біржі
      }
      synced = Date.now();
      bars.slice(0, -1).forEach(cb); cb(bar);
    } catch { /* наступна звірка */ }
  };
  const stop = S.bt.sub('live_trades_' + btSym(info(id).sym), d => {
    const x = { at: Date.now(), t: d.microtimestamp / 1000, p: +d.price_str, v: +d.amount_str };
    last = [...last.filter(y => y.at > x.at - 10000), x];
    if (x.at - synced > 15000) { sync(); return; }
    add(x.t, x.p, x.v); cb(bar);
  });
  const timer = setInterval(sync, 10000);
  sync();
  return () => { off = true; clearInterval(timer); stop(); };
}

export function subBars(id, t, cb) {
  const tf = feedTf(id, t);
  if (tf.base) {
    const key = tailKey(id, tf);
    return subBars(id, tf.base, k => {
      const at = bucket(k.timestamp, tf);
      if (tail?.key !== key || at < tail.at) return;
      if (at > tail.at) tail = { key, at, map: new Map() };
      tail.map.set(k.timestamp, k);
      cb(glue([...tail.map.values()], tf)[0]);
    });
  }
  const { ex, sym } = info(id);
  if (ex === 'bn' || ex === 'bf') return S[ex].sub(`${sym.toLowerCase()}@kline_${tf.bn}`, ({ k }) => cb(mk(k.t, k.o, k.h, k.l, k.c, k.v, k.V)));
  if (ex === 'by' || ex === 'bs') return S[ex].sub(`kline.${tf.by}.${sym}`, d => d.forEach(k => cb(mk(k.start, k.open, k.high, k.low, k.close, k.volume))));
  if (ex === 'bt') return btBars(id, tf, cb);
  return S.okc.sub(`candle${tf.ok}|${sym}`, d => d.forEach(k => cb(mk(k[0], k[1], k[2], k[3], k[4], k[6]))));
}

/** cb({p: рядок ціни, o: ціна 24 год тому}) */
export function subQuote(id, cb) {
  const { ex, sym } = info(id);
  if (ex === 'bn' || ex === 'bf') return S[ex].sub(`${sym.toLowerCase()}@miniTicker`, d => cb({ p: d.c, o: +d.o }));
  if (ex === 'by' || ex === 'bs') {
    const st = {}; // лінійні тикери Bybit приходять дельтами
    return S[ex].sub('tickers.' + sym, d => {
      Object.assign(st, d);
      if (st.lastPrice && (d.lastPrice || d.prevPrice24h)) cb({ p: st.lastPrice, o: +st.prevPrice24h });
    });
  }
  if (ex === 'bt') { // ціна — з угод, ціну добу тому перепитуємо раз на 5 хвилин
    let o = null, at = 0;
    const day = () => { at = Date.now(); fetchQuote(id).then(q => { o = q.o; cb(q); }, () => { at -= 240e3; }); };
    day();
    return S.bt.sub('live_trades_' + btSym(sym), d => { if (Date.now() - at > 300e3) day(); if (o !== null) cb({ p: d.price_str, o }); });
  }
  return S.okt.sub('tickers|' + sym, ([d]) => cb({ p: d.last, o: +d.open24h }));
}

// ---------------------------------------------------------- пошук символів

const USD = /^(USDT|USDC|FDUSD|USD1|USD|USDE|TUSD)$/;
const SOURCES = {
  bf: async () => (await getJson('https://fapi.binance.com/fapi/v1/ticker/24hr')).filter(s => !s.symbol.includes('_')).map(s => [s.symbol, +s.quoteVolume]),
  bn: async () => (await bnSpot('/api/v3/ticker/24hr?type=MINI')).filter(s => s.count > 0).map(s => [s.symbol, +s.quoteVolume]),
  by: async () => (await byGet('/v5/market/tickers?category=linear')).filter(s => !s.symbol.includes('-')).map(s => [s.symbol, +s.turnover24h]),
  bs: async () => (await byGet('/v5/market/tickers?category=spot')).map(s => [s.symbol, +s.turnover24h]),
  ok: async () => (await okGet('/api/v5/market/tickers?instType=SWAP')).map(s => [s.instId, +s.volCcy24h * +s.last]),
  os: async () => (await okGet('/api/v5/market/tickers?instType=SPOT')).map(s => [s.instId, +s.volCcy24h]),
  bt: async () => (await getJson('https://www.bitstamp.net/api/v2/markets/')).filter(s => s.market_type === 'SPOT' && s.trading === 'Enabled').map(s => [`${s.base_currency}-${s.counter_currency}`, 0]),
};
let symbols = null, symJob = null;

/** Повертає [{id, ticker, base, quote, vol}], кеш на добу; onPart — коли довантажилась ще одна біржа. */
export function loadSymbols(onPart) {
  if (symbols?.done) return Promise.resolve(symbols.list);
  symJob ??= (async () => {
    const cache = load('sym', {}), list = [];
    let failed = 0;
    const put = (ex, rows) => rows.forEach(([sym, lv]) => {
      const id = `${ex}:${sym}`;
      if (!validId(id)) return;
      const s = info(id);
      list.push({ id, ticker: s.ticker, base: s.base, quote: s.quote, words: s.oil?.words, vol: USD.test(s.quote) ? lv : 0 });
    });
    symbols = { list, done: false };
    await Promise.all(Object.entries(SOURCES).map(async ([ex, get]) => {
      const c = cache[ex];
      try {
        if (!c || Date.now() - c.t > DAY) {
          // обсяг потрібен лише для порядку: порядок величини з одним знаком
          cache[ex] = { t: Date.now(), r: (await get()).map(([s, v]) => [s, v > 1 ? Math.round(Math.log10(v) * 10) : 0]) };
        }
      } catch { if (!c) { failed++; return; } }
      put(ex, cache[ex].r);
      onPart?.(list);
    }));
    // обсягів Bitstamp у переліку пар не дає: для порядку беремо соту частину найбільшого ринку тієї ж монети
    const top = {};
    for (const s of list) top[s.base] = Math.max(top[s.base] ?? 0, s.vol);
    for (const s of list) if (s.id.startsWith('bt:') && USD.test(s.quote)) s.vol = Math.max(0, top[s.base] - 20);
    save('sym', cache);
    symbols.done = failed === 0;
    if (failed) symJob = null; // наступне відкриття пошуку спробує ще раз
    return list;
  })();
  return symJob;
}

export function searchSymbols(list, q, exFilter) {
  q = q.toUpperCase().replace(/[\s/\-]/g, '');
  const out = [];
  for (const s of list) {
    if (exFilter && !exFilter.includes(s.id.slice(0, 2))) continue;
    let r = 0;
    if (q) {
      if (s.base === q) r = 300;
      else if (s.ticker === q || s.ticker === q + '.P' || s.base + s.quote === q) r = 400;
      else if (s.base.startsWith(q)) r = 120;
      else if (s.ticker.startsWith(q)) r = 110;
      else if (q.length > 1 && s.words?.some(w => w.startsWith(q))) r = 290;
      else if (s.base.includes(q)) r = 20;
      else continue;
    }
    out.push([r + s.vol, s]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 80).map(x => x[1]);
}
