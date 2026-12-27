// Малювання: приціл, магніт, ручки, збереження. Точки зберігаються як час + ціна.
import { load, save } from './store.js';
import { TOOLS, TWIN, COARSE, defaults, useSets } from './tools.js';
import { h } from './ui.js';
import { ink, drawColor, cur, ends, onColor, inverted } from './chart.js';
import { barEnd, tfOf, fetchRange } from './data.js';
import { tr } from './i18n.js';

const K = window.klinecharts, PANE = 'candle_pane', DRAFT = '__draft';
let chart, layer, on, key = null;
let tool = null, draft = null, cursor = null, sel = null, hidden = false;
let magnet = load('magnet', 'weak'); // off | weak | strong
const items = new Map();
let undoS = [], redoS = [], lastJson = '[]', clicked = false;

const env = b => ({ w: b.width, h: b.height, inv: inverted(), y: v => px({ v }).y, fmt: v => fmtPrice(v), ink, on: onColor, ...ends(), range: rangeOf, steps: stepsOf, vwap: vwapOf, span: spanOf });
export const fmtPrice = v => {
  const p = chart.getSymbol()?.pricePrecision ?? 2;
  return v.toFixed(p).replace(/^(-?\d+)/, m => m.replace(/\B(?=(\d{3})+$)/g, ','));
};

for (const [name, drawingMode] of [['dr', 'step'], ['drf', 'continuous']]) {
  K.registerOverlay({
    name, drawingMode, totalStep: 99,
    needDefaultPointFigure: false, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false,
    createPointFigures({ overlay, coordinates, bounding }) {
      const d = items.get(overlay.id);
      if (!d || !coordinates.length) return [];
      return TOOLS[d.tool].fig(coordinates, d, env(bounding)).filter(Boolean);
    },
  });
}

// ------------------------------------------------------------ координати

const px = p => {
  const o = {};
  if (p.t !== undefined) o.timestamp = p.t;
  if (p.v !== undefined) o.value = p.v;
  return chart.convertToPixel(o, { paneId: PANE });
};
const box = () => chart.getSize(PANE, 'main');

/** Дробовий час під пікселем — для пензля, що йде між свічками. */
function floatTime(x) {
  const bar = chart.getBarSpace().bar, p = chart.convertFromPixel([{ x }], { paneId: PANE })[0];
  const x0 = px({ t: p.timestamp }).x;
  const q = chart.convertFromPixel([{ x: x0 + (x >= x0 ? bar : -bar) }], { paneId: PANE })[0];
  return p.timestamp + Math.abs(q.timestamp - p.timestamp) * ((x - x0) / bar);
}

/** Піксель → точка. Магніт чіпляє до найближчого O/H/L/C свічок під прицілом. */
export function pick(x, y, snap = true) {
  const p = chart.convertFromPixel([{ x, y }], { paneId: PANE })[0];
  const out = { t: p.timestamp, v: p.value, snapped: false };
  if (!snap || magnet === 'off') return out;
  const list = chart.getDataList(), bar = chart.getBarSpace().bar;
  // коли свічки вузькі, пальцем не влучити в одну — дивимось і на сусідні
  const reach = Math.max(bar / 2, COARSE ? 12 : 6), n = Math.ceil(reach / bar);
  let best = null;
  for (let i = p.dataIndex - n; i <= p.dataIndex + n; i++) {
    const k = list[i];
    if (!k) continue;
    const bx = px({ t: k.timestamp }).x, dx = Math.abs(bx - x);
    if (i !== p.dataIndex && dx > reach) continue;
    for (const f of ['high', 'low', 'open', 'close']) {
      const dy = Math.abs(px({ v: k[f] }).y - y), d = Math.hypot(dx * 0.6, dy);
      if (!best || d < best.d - 0.01) best = { d, dy, t: k.timestamp, v: k[f] };
    }
  }
  if (best && (magnet === 'strong' || best.dy <= (COARSE ? 36 : 22))) return { t: best.t, v: best.v, snapped: true };
  return out;
}

// ------------------------------------------------------- обсяг за проміжок

// Дрібні свічки проміжків: ключ — символ і межі. Живий проміжок (правий край — ще незакрита свічка) оновлюємо раз на хвилину.
const fine = new Map(), waits = new Map();
function small(d, from, to) {
  const id = `${key}|${from}|${to}`, got = fine.get(id), live = to > Date.now();
  if (d.id !== DRAFT && !got?.busy && (!got || (got.at < Date.now() - (got.bars ? 60e3 : 15e3) && (live || !got.bars)))) {
    const w = waits.get(d.id);
    if (w?.id !== id) { // поки фігуру тягнуть, межі міняються — чекаємо, доки стануть
      clearTimeout(w?.timer);
      waits.set(d.id, { id, timer: setTimeout(async () => {
        waits.delete(d.id);
        const sym = key, slot = { ...got, busy: true, at: Date.now() };
        fine.set(id, slot);
        try { slot.bars = (await fetchRange(sym, from, to)).bars; } catch { /* лишаються свічки з екрана */ }
        slot.busy = false; slot.at = Date.now();
        if (fine.size > 40) fine.delete(fine.keys().next().value);
        if (key === sym && items.get(d.id) === d) paint(d);
      }, 350) });
    }
  }
  return got?.bars ?? null;
}
const between = (from, to) => chart.getDataList().filter(k => k.timestamp >= from && k.timestamp < to);

/** Межі й свічки профілю. Правий край — кінець свічки того таймфрейму, на якому точку поставили. */
function rangeOf(d) {
  const [a, b] = d.pts.map(p => p.t).sort((x, y) => x - y), to = barEnd(b, tfOf(d.s.tf ?? cur.tf.id)), half = chart.getBarSpace().bar / 2;
  const x0 = px({ t: a }).x - half, x1 = px({ t: to }).x - half;
  return { x0, x1: Math.max(x1, x0 + 2), bars: small(d, a, to) ?? between(a, to) };
}
/** Сходинки з [час, ціна]: нова ціна діє від свічки графіка, у якій з’явилась. */
function stepsOf(dev, x0, x1) {
  const half = chart.getBarSpace().bar / 2, out = [];
  for (const [t, v] of dev) {
    const x = out.length ? Math.max(x0, Math.min(x1, px({ t }).x - half)) : x0, y = px({ v }).y, last = out.at(-1);
    if (last?.x === x) last.y = y; else out.push({ x, y });
  }
  return out.flatMap((p, i) => [...(i ? [{ x: p.x, y: out[i - 1].y }] : []), p, ...(i === out.length - 1 ? [{ x: x1, y: p.y }] : [])]);
}
function vwapOf(d) {
  const list = chart.getDataList(), from = d.pts[0].t;
  if (!list.length || from > list.at(-1).timestamp) return null;
  let pv = 0, vol = 0;
  const add = k => { pv += ((k.high + k.low + k.close) / 3) * k.volume; vol += k.volume; };
  if (list[0].timestamp > from) { // початок ще не завантажений у графік
    const old = small(d, from, list[0].timestamp);
    if (!old) return null;
    old.forEach(add);
  }
  const { from: a, to: b } = chart.getVisibleRange(), pts = [];
  list.forEach((k, i) => { if (k.timestamp < from) return; add(k); if (vol && i >= a - 1 && i <= b + 1) pts.push({ dataIndex: i, value: pv / vol }); });
  return pts.length ? chart.convertToPixel(pts, { paneId: PANE }) : null;
}
function spanOf(d) {
  const [a, b] = d.pts.map(p => p.t).sort((x, y) => x - y), n = Math.round(Math.abs(px({ t: b }).x - px({ t: a }).x) / chart.getBarSpace().bar), m = Math.round((b - a) / 60e3), g = Math.floor(m / 60), days = Math.floor(g / 24);
  const time = days ? tr('{0}д {1}г', days, g % 24) : g ? tr('{0}г {1}хв', g, m % 60) : tr('{0}хв', m), list = chart.getDataList();
  const vol = list.length && list[0].timestamp <= a ? between(a, barEnd(b, cur.tf)).reduce((s, k) => s + k.volume, 0) : 0;
  return tr('{0} св.', n) + ` · ${time}` + (vol ? ` · ${tr('Обс.')} ${vol >= 1e6 ? (vol / 1e6).toFixed(2) + 'M' : vol >= 1e3 ? (vol / 1e3).toFixed(2) + 'K' : vol.toFixed(2)}` : '');
}
/** Після постановки чи перетягування: профіль запам’ятовує таймфрейм країв, якір VWAP сідає на середню ціну своєї свічки. */
const stamp = d => {
  if (TOOLS[d.tool].range) d.s.tf = cur.tf.id;
  if (!TOOLS[d.tool].onBar) return;
  const p = d.pts[0], k = chart.getDataList().findLast(k => k.timestamp <= p.t);
  if (k) { p.v = (k.high + k.low + k.close) / 3; if (items.get(d.id) === d) paint(d); }
};

// --------------------------------------------------------- стан і запис

const list = () => [...items.values()].filter(d => d.id !== DRAFT);
const plain = d => ({ id: d.id, tool: d.tool, pts: d.pts.map(({ t, v }) => ({ t, v })), s: d.s, ...(d.lock ? { lock: true } : {}) });

let typing = null;
/** tag — набір тексту в одному полі: усі його літери разом — один крок скасування. */
function commit(tag = null) {
  const json = JSON.stringify(list().map(plain));
  if (json === lastJson) return;
  if (!tag || tag !== typing) { undoS.push(lastJson); if (undoS.length > 60) undoS.shift(); }
  typing = tag; redoS = []; lastJson = json;
  save('d:' + key, JSON.parse(json));
  on.change();
}
const toPoints = d => d.pts.map(p => ({ timestamp: p.t, value: p.v }));
const locked = d => d.id === DRAFT || d.lock || sel !== d.id;

function put(d) {
  items.set(d.id, d);
  chart.createOverlay({
    name: TOOLS[d.tool].free ? 'drf' : 'dr', id: d.id, paneId: PANE, points: toPoints(d), lock: locked(d), visible: !hidden,
    onClick: () => { clicked = true; if (!tool) select(d.id); return true; },
    onRightClick: e => { e.preventDefault?.(); clicked = true; select(d.id); return true; },
    onPressedMoving: e => {
      if (TOOLS[d.tool].only === 'v' || d.tool === 'hray') { // горизонталь тягнеться разом із магнітом
        const q = pick(e.x, e.y);
        e.overlay.points[0].value = q.v;
      }
      d.pts = e.overlay.points.map(p => ({ t: p.timestamp, v: p.value }));
    },
    onPressedMoveEnd: () => { stamp(d); commit(); },
  });
}
function wipe() {
  for (const id of items.keys()) chart.removeOverlay({ id });
  items.clear();
}
// extendData — щоразу новий об’єкт: зміни самого вигляду бібліотека не бачить і без нього чекала б наступного тику ціни.
const paint = d => chart.overrideOverlay({ id: d.id, points: toPoints(d), lock: locked(d), visible: !hidden || d.id === DRAFT, extendData: {} });

const okPoint = p => Number.isFinite(p?.t) && Number.isFinite(p?.v);
const okItem = d => d && TOOLS[d.tool] && Array.isArray(d.pts) && d.pts.every(okPoint) && d.pts.length >= (TOOLS[d.tool].free ? 2 : TOOLS[d.tool].expand ? 3 : TOOLS[d.tool].n) && /^#[0-9a-f]{6}$/i.test(d.s?.c ?? '');

export function open(symbolId) {
  stop(); select(null); wipe();
  key = symbolId;
  const saved = load('d:' + key, []);
  (Array.isArray(saved) ? saved : []).filter(okItem).forEach(d => put({ ...d, s: { ...defaults(d.tool), ...d.s } }));
  lastJson = JSON.stringify(list().map(plain));
  undoS = []; redoS = [];
  on.change();
}

/** Ключ k змінили в іншій половині екрана чи вкладці: малюнки того самого символу беремо звідти, щоб не затерти своїми, магніт — теж. */
export function sync(k) {
  if (k === 'magnet') magnet = load(k, magnet);
  if (k === 'd:' + key && !draft && JSON.stringify(load(k, [])) !== lastJson) open(key);
}

function travel(from, to) {
  if (!from.length) return;
  stop(); select(null); typing = null;
  to.push(lastJson); lastJson = from.pop();
  wipe();
  JSON.parse(lastJson).forEach(put);
  save('d:' + key, JSON.parse(lastJson));
  on.change();
}
export const undo = () => (tool && draft ? stepBack() : travel(undoS, redoS));
export const redo = () => travel(redoS, undoS);
export const can = () => ({ undo: undoS.length > 0 || !!draft, redo: redoS.length > 0, count: list().length, hidden, draft: !!draft });

// ------------------------------------------------------------- виділення

export const selected = () => items.get(sel) ?? null;
export function select(id) {
  if (sel === id) return;
  const prev = items.get(sel);
  sel = id;
  if (prev) paint(prev);
  const d = items.get(id);
  layer.querySelectorAll('.hd:not(.guest)').forEach(e => e.remove());
  if (d) { paint(d); addHandles(d); requestAnimationFrame(follow); }
  on.select(d ?? null);
}
export function remove(id = sel) {
  if (!items.has(id)) return;
  if (sel === id) select(null);
  items.delete(id); chart.removeOverlay({ id });
  commit();
}
export function removeAll() {
  stop(); select(null); wipe(); commit();
}
export function clone() {
  const d = selected(); if (!d) return;
  const dy = 24;
  const c = { ...structuredClone(plain(d)), id: newId(), lock: false };
  c.pts = d.pts.map(p => ({ t: p.t, v: chart.convertFromPixel([{ y: px({ v: p.v }).y + dy }], { paneId: PANE })[0].value }));
  put(c); commit(); select(c.id);
}
export function restyle(patch) {
  const d = selected(); if (!d) return;
  Object.assign(d.s, patch);
  const k = Object.keys(patch)[0];
  paint(d); commit(k === 'cap' || k === 'text' ? d.id + k : null);
  const { text, tf, cap, other, ...keep } = d.s;
  save('styles', { ...load('styles', {}), [d.tool]: keep }); // наступна така фігура — з тим самим виглядом
  on.select(d);
}
/** Фіба стає парною собі. Точки, крок і вигляд лишаються, а рівні й заливка в кожної свої: чужі чекають в other, доки її повернуть. */
export function turnOver() {
  const d = selected(), tool = TWIN[d?.tool]; if (!tool) return;
  const mine = s => Object.fromEntries(['lv', 'sets', 'neg', 'fill'].filter(k => k in s).map(k => [k, s[k]])), { lv, sets, neg, fill, other, ...rest } = d.s;
  d.s = { ...rest, ...mine({ ...styleFor(tool), ...(Array.isArray(other?.lv) && other) }), other: mine(d.s) };
  d.tool = tool;
  paint(d); commit(); on.select(d);
}
/** Де на графіку стоїть фігура: 0 — лівий край, 1 — правий. */
export const middle = d => { const xs = d.pts.map(p => px(p).x).filter(Number.isFinite); return xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 / box().width : 0; };
export function toggleLock() {
  const d = selected(); if (!d) return;
  d.lock = !d.lock; paint(d); commit(); on.select(d);
}
export function setHidden(v) { hidden = v; select(null); list().forEach(paint); on.change(); }
export function setMagnet(m) { magnet = m; save('magnet', m); if (tool) moveTo(cursor.x, cursor.y); }
export const getMagnet = () => magnet;
const newId = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------------------------------------------------------------- ручки

function handlesOf(d) {
  const T = TOOLS[d.tool];
  if (T.free) return [];
  if (T.handles) return T.handles;
  const base = d.pts.map((_, i) => ({ get: p => p[i], set: (p, q) => { p[i].t = q.t; p[i].v = q.v; } }));
  if (T.only) base[0].set = (p, q) => { p[0][T.only] = q[T.only]; };
  return base.concat(T.extra ?? []);
}
const at = (d, g) => {
  const c = px(g.get(d.pts)), b = box(), only = TOOLS[d.tool].only;
  return { x: only === 'v' ? b.width * 0.6 : c.x, y: only === 't' ? b.height * 0.5 : c.y };
};
/** Ручка на графіку: spot() — де вона, move(точка) — куди її ведуть, end() — відпустили. */
function grip(cls, spot, move, end = () => {}) {
  const el = h('div.' + cls);
  let off = null;
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    el.setPointerCapture(e.pointerId);
    const c = spot();
    off = { x: c.x - e.clientX, y: c.y - e.clientY };
    el.classList.add('on');
  });
  el.addEventListener('pointermove', e => {
    if (!off) return;
    move(pick(e.clientX + off.x, e.clientY + off.y));
  });
  const up = () => { if (off) { off = null; el.classList.remove('on'); aim(null); end(); } };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  layer.append(el);
  return el;
}
function addHandles(d) {
  if (d.lock) return;
  for (const g of handlesOf(d)) grip('hd', () => at(d, g), q => { g.set(d.pts, q); paint(d); aim(q); }, () => { stamp(d); commit(); }).g = g;
}
let boxKey = '';
function place() {
  const b = box(), r = [b.left, b.top, b.width, b.height].map(Math.round);
  if (r.join() !== boxKey) { boxKey = r.join(); layer.style.cssText = `left:${r[0]}px;top:${r[1]}px;width:${r[2]}px;height:${r[3]}px`; }
}
/** Ручки їдуть за графіком, поки фігура виділена. */
function follow() {
  const d = selected();
  if (!d) return;
  place();
  for (const el of layer.querySelectorAll('.hd:not(.guest)')) {
    const c = at(d, el.g);
    el.style.transform = `translate(${c.x}px,${c.y}px)`;
  }
  requestAnimationFrame(follow);
}
let guests = null;
/** Ручки індикатора: get() — де стоять його точки, [{ i, v }], номер свічки й ціна; set(номер точки, куди) — її ведуть. null — прибрати. */
export function hold(o) {
  guests?.els.forEach(el => el.remove());
  guests = o && { ...o, els: [] };
  if (o) ride(guests);
}
function ride(g) {
  if (g !== guests) return;
  const pts = g.get(), spot = (k, { i, v } = g.get()[k]) => chart.convertToPixel({ dataIndex: i, value: v }, { paneId: PANE });
  while (g.els.length > pts.length) g.els.pop().remove();
  while (g.els.length < pts.length) { const k = g.els.length; g.els.push(grip('hd.guest', () => spot(k), q => g.set(k, q))); }
  if (pts.length) place();
  g.els.forEach((el, k) => {
    const c = spot(k), to = `translate(${c.x}px,${c.y}px)`;
    if (el.style.transform !== to) el.style.transform = to;
    if (el.matches('.on')) aim({ t: chart.getDataList()[pts[k].i]?.timestamp, v: pts[k].v }); // точка стає на край тіні, а не під палець
  });
  requestAnimationFrame(() => ride(g));
}
/** Приціл на точці. Бібліотека округлює y до пікселя — уточнюємо, щоб мітка показувала саму ціну. */
function aim(q) {
  if (!q) return chart.executeAction('onCrosshairChange', undefined);
  const c = px(q), [a, b] = chart.convertFromPixel([{ y: c.y }, { y: c.y + 1 }], { paneId: PANE });
  const y = a.value === b.value ? c.y : c.y + (q.v - a.value) / (b.value - a.value);
  chart.executeAction('onCrosshairChange', { x: c.x, y, paneId: PANE });
}

// ----------------------------------------------------------- малювання

export const activeTool = () => tool;

export function start(name) {
  stop(); select(null);
  if (hidden) setHidden(false);
  tool = name;
  place();
  layer.classList.add('draw');
  const b = box();
  cursor = { x: b.width / 2, y: b.height / 2 };
  if (!TOOLS[name].free && COARSE) moveTo(cursor.x, cursor.y);
  on.tool(tool, 0);
}
export function stop() {
  if (!tool) return;
  tool = null;
  dropDraft();
  layer.classList.remove('draw');
  aim(null);
  on.tool(null, 0);
}
function dropDraft() {
  if (!draft) return;
  items.delete(DRAFT); chart.removeOverlay({ id: DRAFT }); draft = null;
}
function stepBack() {
  if (draft.pts.length <= 2) { dropDraft(); on.tool(tool, 0); on.change(); return; }
  draft.pts.splice(-2, 1);
  paint(draft); on.tool(tool, draft.pts.length - 1);
}
const styleFor = t => {
  const saved = load('styles', {})[t];
  const s = structuredClone({ ...defaults(t), ...(TOOLS[t].color ? {} : { c: drawColor() }), ...saved });
  return TOOLS[t].sets ? { ...s, ...useSets(s) } : s; // збережений вигляд міг лишитись зі старими наборами
};

function moveTo(x, y) {
  const b = box();
  cursor = { x: Math.max(0, Math.min(b.width, x)), y: Math.max(0, Math.min(b.height, y)) };
  const q = pick(cursor.x, cursor.y, tool !== 'text');
  cursor.q = q;
  aim(q);
  if (draft) { draft.pts[draft.pts.length - 1] = { t: q.t, v: q.v }; paint(draft); }
}
function dropPoint() {
  // остання точка чернетки ще їде за прицілом і поставленою не вважається
  const q = cursor.q, n = TOOLS[tool].n, placed = draft ? draft.pts.length - 1 : 0;
  if (!Number.isFinite(q?.t) || !Number.isFinite(q?.v)) return;
  if (placed + 1 >= n) return finish(draft ? draft.pts : [{ t: q.t, v: q.v }]);
  if (!draft) {
    draft = { id: DRAFT, tool, pts: [{ t: q.t, v: q.v }, { t: q.t, v: q.v }], s: styleFor(tool) };
    put(draft);
  } else {
    draft.pts.push({ t: q.t, v: q.v });
    paint(draft);
  }
  on.tool(tool, draft.pts.length - 1);
  on.change();
}
async function finish(pts) {
  const t = tool, s = styleFor(t), b = box();
  pts = pts.map(p => ({ ...p }));
  if (TOOLS[t].expand) pts = TOOLS[t].expand(pts[0], (dx, dy) => { // решту точок ставимо від першої: dx у пікселях, dy — частка висоти в бік дешевшого
    const q = chart.convertFromPixel([{ x: px(pts[0]).x + dx, y: Math.max(4, Math.min(b.height - 4, px(pts[0]).y + (inverted() ? -dy : dy) * b.height)) }], { paneId: PANE })[0];
    return { t: dx ? q.timestamp : pts[0].t, v: q.value };
  });
  stop();
  if (t === 'text') { s.text = await on.askText(''); if (!s.text) return; }
  const d = { id: newId(), tool: t, pts, s };
  stamp(d); put(d); commit(); select(d.id);
}

function bindLayer() {
  const ptr = new Map();
  let base = null, moved = false, downAt = 0, pinch = null, stroke = false;
  const pos = e => { const r = layer.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const two = () => { const [a, b] = [...ptr.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };

  layer.addEventListener('pointerdown', e => {
    if (!tool || e.target !== layer) return;
    e.preventDefault();
    layer.setPointerCapture(e.pointerId);
    ptr.set(e.pointerId, pos(e));
    if (ptr.size === 2) { pinch = two(); base = null; if (stroke) { stroke = false; dropDraft(); } return; }
    const p = pos(e); moved = false; downAt = e.timeStamp;
    if (TOOLS[tool].free) {
      stroke = true;
      const v = pick(p.x, p.y, false).v, t = floatTime(p.x);
      draft = { id: DRAFT, tool, pts: [{ t, v }, { t, v }], s: styleFor(tool) };
      put(draft);
    } else if (e.pointerType === 'mouse') {
      moveTo(p.x, p.y); base = { x: p.x, y: p.y, cx: p.x, cy: p.y }; dropPoint();
    } else base = { x: p.x, y: p.y, cx: cursor.x, cy: cursor.y };
  });
  layer.addEventListener('pointermove', e => {
    if (!tool) return;
    const p = pos(e);
    if (ptr.has(e.pointerId)) ptr.set(e.pointerId, p);
    if (pinch && ptr.size === 2) { // двома пальцями графік рухається й масштабується і під час малювання
      const q = two();
      chart.scrollByDistance(q.x - pinch.x);
      if (pinch.d > 10) chart.zoomAtCoordinate(q.d / pinch.d, { x: q.x, y: q.y });
      pinch = q; moveTo(cursor.x, cursor.y);
      return;
    }
    if (stroke) {
      const last = px(draft.pts.at(-1));
      if (Math.hypot(last.x - p.x, last.y - p.y) < 3 || draft.pts.length > 600) return;
      draft.pts.push({ t: floatTime(p.x), v: pick(p.x, p.y, false).v }); paint(draft);
      return;
    }
    if (TOOLS[tool].free) return;
    if (e.pointerType === 'mouse') { if (base && Math.hypot(p.x - base.x, p.y - base.y) > 6) moved = true; return moveTo(p.x, p.y); }
    if (!base) return;
    if (!moved && Math.hypot(p.x - base.x, p.y - base.y) < 7) return;
    moved = true;
    moveTo(base.cx + p.x - base.x, base.cy + p.y - base.y); // приціл їде поруч, палець його не закриває
  });
  const up = e => {
    if (!ptr.delete(e.pointerId)) return;
    if (pinch) { if (!ptr.size) pinch = null; base = null; return; }
    if (stroke) { stroke = false; if (draft?.pts.length > 3) finish(draft.pts.slice(1)); else dropDraft(); return; }
    if (!tool || !base || e.type === 'pointercancel') { base = null; return; }
    if (e.pointerType === 'mouse') { if (moved && draft) dropPoint(); } // протягнув із натиснутою кнопкою
    else if (!moved && e.timeStamp - downAt < 600) dropPoint();
    base = null;
  };
  layer.addEventListener('pointerup', up);
  layer.addEventListener('pointercancel', up);
  layer.addEventListener('wheel', e => {
    if (!tool) return;
    e.preventDefault();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) chart.scrollByDistance(-e.deltaX);
    else chart.zoomAtCoordinate(e.deltaY < 0 ? 1.1 : 0.9, pos(e));
  }, { passive: false });
}

export function init(c, host, hooks) {
  chart = c; on = hooks;
  layer = h('div.layer');
  host.append(layer);
  bindLayer();
  // дотик по графіку повз фігуру знімає виділення; той, що щойно її домалював, і дотик по панелі фігури — ні
  let d0 = null;
  host.addEventListener('pointerdown', e => { d0 = { x: e.clientX, y: e.clientY, sel }; clicked = false; }, true);
  host.addEventListener('pointerup', e => {
    if (!sel || d0?.sel !== sel || !e.target.closest('#chart') || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 6) return;
    setTimeout(() => { if (!clicked) select(null); }, 60);
  }, true);
}
