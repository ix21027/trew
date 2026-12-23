// Списки спостереження та пошук символів.
import { load, save } from './store.js';
import { tr } from './i18n.js';
import { info, validId, subQuote, fetchQuote, loadSymbols, searchSymbols, EX } from './data.js';
import { h, btn, icon, sheet, ask, confirmSheet, toast } from './ui.js';

const DEF = [{ id: 'l1', name: tr('Мій список'), items: ['bf:BTCUSDT', 'bf:ETHUSDT', 'bf:SOLUSDT', 'bf:BNBUSDT', 'bf:XAUUSDT', 'bf:NVDAUSDT', 'bf:TSLAUSDT'] }];
let lists, curId, root, open, editing = false, live = false;
const quotes = load('quotes', {}); // останні ціни — щоб список не був порожній до першого тіку
const subs = new Map(), rowsById = new Map();

export function boot() {
  const raw = load('lists', DEF);
  lists = (Array.isArray(raw) ? raw : DEF)
    .filter(l => l && typeof l.name === 'string' && Array.isArray(l.items))
    .map(l => ({ id: String(l.id), name: l.name, items: [...new Set(l.items.filter(validId))] }));
  if (!lists.length) lists = structuredClone(DEF);
  curId = load('list', lists[0].id);
}
const cur = () => lists.find(l => l.id === curId) ?? lists[0];
const store = () => { save('lists', lists); save('list', cur().id); };
export const current = () => cur();
export const has = id => cur().items.includes(id);
export const listsWith = id => lists.map(l => ({ id: l.id, name: l.name, on: l.items.includes(id) }));

export function put(id, listId = cur().id, on = true) {
  const l = lists.find(x => x.id === listId);
  if (on && !l.items.includes(id)) l.items.push(id);
  if (!on) l.items = l.items.filter(x => x !== id);
  store(); render();
}

// ------------------------------------------------------------------ ціни

const dec = s => { const m = /\.(\d*?)0*$/.exec(s); return m ? m[1].length : 0; };
const group = s => s.replace(/^(-?\d+)/, m => m.replace(/\B(?=(\d{3})+$)/g, ','));

function onQuote(id, { p, o }) {
  const q = (quotes[id] ??= {});
  q.d = Math.min(12, Math.max(q.d ?? 0, dec(p)));
  q.p = +p; q.o = o; q.live = Date.now();
  dirty.add(id);
  raf ??= requestAnimationFrame(() => { raf = null; dirty.forEach(paintRow); dirty.clear(); });
}
const dirty = new Set();
let raf = null;

function paintRow(id) {
  const r = rowsById.get(id), q = quotes[id];
  if (!r || !q?.p) return;
  const ch = q.p - q.o, d = q.d ?? 2, up = ch >= 0;
  r.price.textContent = group(q.p.toFixed(d));
  r.chg.textContent = q.o > 0 ? `${up ? '+' : '−'}${group(Math.abs(ch).toFixed(d))}  ${up ? '+' : '−'}${Math.abs((ch / q.o) * 100).toFixed(2)}%` : '';
  r.chg.className = 'chg ' + (up ? 'up' : 'dn');
}

/** Потоки цін тримаємо лише поки список на екрані. */
export function setLive(on) {
  live = on; wire();
}
let probe;
function wire() {
  const want = new Set(live ? cur().items : []);
  for (const [id, off] of subs) if (!want.has(id)) { off(); subs.delete(id); }
  for (const id of want) if (!subs.has(id)) subs.set(id, subQuote(id, q => onQuote(id, q)));
  clearTimeout(probe);
  if (!live) { save('quotes', Object.fromEntries(Object.entries(quotes).filter(([id]) => lists.some(l => l.items.includes(id))).map(([id, { p, o, d }]) => [id, { p, o, d }]))); return; }
  // тихі інструменти можуть не дати жодного тіку — питаємо ціну один раз
  probe = setTimeout(async () => {
    for (const id of want) {
      if (!live || quotes[id]?.live > Date.now() - 60000) continue;
      try { onQuote(id, await fetchQuote(id)); } catch { rowsById.get(id)?.el.classList.add('dead'); }
    }
  }, 2500);
}

// ------------------------------------------------------------------ екран

const HUES = ['#f7931a', '#627eea', '#9945ff', '#089981', '#2962ff', '#e91e63', '#00897b', '#c2185b', '#5d4037', '#546e7a', '#7b1fa2', '#ef6c00'];
export function badge(id) {
  const { base } = info(id);
  let n = 0;
  for (const c of base) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const known = { BTC: 0, ETH: 1, SOL: 2 }[base];
  return h('span.badge', { style: `background:${HUES[known ?? n % HUES.length]}`, 'aria-hidden': 'true' }, base.replace(/^1000+/, '').slice(0, 1));
}

export function init(el, onOpen) {
  root = el; open = onOpen;
  boot(); render();
}

export function render() {
  const l = cur();
  rowsById.clear();
  const head = h('header.top', {},
    editing ? h('b.ttl', {}, l.name) : h('button.ttl', { type: 'button', onclick: pickList }, h('b', {}, l.name), icon('down')),
    h('span.sp'),
    editing
      ? h('button.txt', { type: 'button', onclick: () => { editing = false; render(); } }, tr('Готово'))
      : [btn('plus', tr('Додати символ'), () => search('add')), l.items.length ? btn('pencil', tr('Редагувати список'), () => { editing = true; render(); }) : null]);
  const ul = h('ul.wl' + (editing ? '.edit' : ''), {}, l.items.map(row));
  const empty = !l.items.length && h('div.empty', {}, h('p', {}, tr('У списку ще нічого немає.')), h('button.main', { type: 'button', onclick: () => search('add') }, tr('Додати символ')));
  root.replaceChildren(head, h('div.scroll', {}, ul, empty));
  l.items.forEach(paintRow);
  mark(active);
  wire();
}

let active = null;
export function mark(id) {
  active = id;
  for (const [k, r] of rowsById) r.el.classList.toggle('act', k === id);
}

function row(id) {
  const s = info(id), price = h('div.price', {}, '—'), chg = h('div.chg');
  const body = h('div.rb', { role: 'button', tabindex: '0' }, badge(id),
    h('div.nm', {}, h('b', {}, s.ticker), h('small', {}, `${s.exName} · ${s.kind}`)), h('div.pr', {}, price, chg));
  const del = () => { const l = cur(), i = l.items.indexOf(id); put(id, l.id, false); toast(tr('{0} прибрано', s.ticker), tr('Повернути'), () => { l.items.splice(i, 0, id); store(); render(); }); };
  const el = h('li', {},
    editing ? h('button.ib', { type: 'button', 'aria-label': tr('Прибрати {0}', s.ticker), onclick: del }, icon('minus')) : h('button.del', { type: 'button', tabindex: '-1', 'aria-hidden': 'true', onclick: del }, icon('trash')),
    body, editing && h('span.drag', { 'aria-hidden': 'true' }, icon('drag')));
  rowsById.set(id, { el, price, chg });
  if (editing) { dragSort(el, id); return el; }
  swipe(el, body);
  const go = () => { if (el.classList.contains('open')) el.classList.remove('open'); else open(id); };
  body.addEventListener('click', e => { if (!body.swiped) go(e); body.swiped = false; });
  body.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  return el;
}

/** Змахнути рядок ліворуч — з’явиться «видалити». */
function swipe(el, body) {
  let s = null;
  body.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') s = { x: e.clientX, y: e.clientY, on: false, was: el.classList.contains('open') ? -72 : 0 }; body.swiped = false; });
  body.addEventListener('pointermove', e => {
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { s = null; return; }
      if (Math.abs(dx) < 8) return;
      s.on = true; body.setPointerCapture(e.pointerId); body.swiped = true;
      root.querySelectorAll('.wl .open').forEach(o => o !== el && o.classList.remove('open'));
      el.classList.add('sw');
    }
    s.dx = Math.max(-110, Math.min(0, s.was + dx));
    body.style.transform = `translateX(${s.dx}px)`;
  });
  const end = () => {
    if (s?.on) { body.style.transform = ''; el.classList.remove('sw'); el.classList.toggle('open', s.dx < -40); }
    s = null;
  };
  body.addEventListener('pointerup', end);
  body.addEventListener('pointercancel', end);
}

function dragSort(el, id) {
  const grip = el.querySelector('.drag');
  let y0 = null;
  grip.addEventListener('pointerdown', e => { e.preventDefault(); grip.setPointerCapture(e.pointerId); y0 = e.clientY; el.classList.add('mv'); });
  grip.addEventListener('pointermove', e => {
    if (y0 === null) return;
    const H = el.offsetHeight, dy = e.clientY - y0;
    const swap = dy > H / 2 ? el.nextElementSibling : dy < -H / 2 ? el.previousElementSibling : null;
    if (swap) { dy > 0 ? swap.after(el) : swap.before(el); y0 += dy > 0 ? H : -H; }
    el.style.transform = `translateY(${e.clientY - y0}px)`;
  });
  const end = () => {
    if (y0 === null) return;
    y0 = null; el.style.transform = ''; el.classList.remove('mv');
    const order = [...el.parentNode.children], byEl = new Map([...rowsById].map(([k, r]) => [r.el, k]));
    cur().items = order.map(x => byEl.get(x)); store();
  };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
}

// ----------------------------------------------------------- вибір списку

async function newList() {
  const name = await ask(tr('Новий список'), '', tr('Створити'));
  if (!name) return null;
  const l = { id: 'l' + Date.now().toString(36), name, items: [] };
  lists.push(l); curId = l.id; store(); render();
  return l;
}
function pickList() {
  const box = h('div');
  const s = sheet(tr('Списки'), box);
  const paint = () => box.replaceChildren(
    ...lists.map(l => h('div.row.li' + (l === cur() ? '.on' : ''), {},
      h('button.grow', { type: 'button', onclick: () => { curId = l.id; store(); s.shut(); render(); } }, h('span', {}, l.name), h('small', {}, String(l.items.length))),
      btn('pencil', tr('Перейменувати «{0}»', l.name), async () => { const n = await ask(tr('Назва списку'), l.name); if (n) { l.name = n; store(); paint(); render(); } }),
      lists.length > 1 && btn('trash', tr('Видалити «{0}»', l.name), async () => {
        if (l.items.length && !await confirmSheet(tr('Видалити «{0}»?', l.name), tr('Видалити'))) return;
        lists = lists.filter(x => x !== l); store(); paint(); render();
      }))),
    h('button.row.add', { type: 'button', onclick: async () => { if (await newList()) s.shut(); } }, icon('plus'), h('span', {}, tr('Створити список'))));
  paint();
}

/** Додати відкритий символ у будь-який зі списків. */
export function addTo(id) {
  const box = h('div'), s = sheet(tr('{0} у списках', info(id).ticker), box);
  const paint = () => box.replaceChildren(
    ...listsWith(id).map(l => h('button.row', { type: 'button', 'aria-pressed': String(l.on), onclick: () => { put(id, l.id, !l.on); paint(); } }, h('span', {}, l.name), h('span.sp'), l.on && icon('check'))),
    h('button.row.add', { type: 'button', onclick: async () => { const l = await newList(); if (l) { put(id, l.id); s.shut(); } } }, icon('plus'), h('span', {}, tr('Створити список'))));
  paint();
}

// ------------------------------------------------------------------ пошук

const CHIPS = [[tr('Усі'), null], [tr('Binance ф’ючерси'), ['bf']], [tr('Binance спот'), ['bn']], ['Bybit', ['by', 'bs']], ['OKX', ['ok', 'os']]];

/** mode: 'open' — торкання відкриває графік; 'add' — додає у список. */
export function search(mode) {
  let list = [], ex = null, busy = true, timer;
  const inp = h('input', { type: 'search', placeholder: tr('Пошук'), autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': tr('Пошук символу') });
  const chips = h('div.chips'), res = h('ul.wl.find');
  const s = sheet(mode === 'add' ? tr('Додати символ') : tr('Пошук символу'), [h('div.sbox', {}, icon('search'), inp), chips, res], { full: true });
  const paintChips = () => chips.replaceChildren(...CHIPS.map(([t, f]) => h('button' + (f === ex ? '.on' : ''), { type: 'button', 'aria-pressed': String(f === ex), onclick: () => { ex = f; paintChips(); paint(); } }, t)));
  const paint = () => {
    const found = searchSymbols(list, inp.value, ex);
    if (!found.length) return res.replaceChildren(h('li.note', {}, busy ? tr('Завантажую символи…') : list.length ? tr('Нічого не знайдено') : tr('Біржі не відповідають. Перевір мережу й відкрий пошук ще раз.')));
    res.replaceChildren(...found.map(({ id }) => {
      const i = info(id), mk = () => icon(has(id) ? 'check' : 'plus');
      const b = h('button.ib' + (has(id) ? '.on' : ''), { type: 'button', 'aria-label': tr('{0} у список', i.ticker) }, mk());
      const flip = () => { put(id, undefined, !has(id)); b.classList.toggle('on', has(id)); b.replaceChildren(mk()); };
      b.addEventListener('click', e => { e.stopPropagation(); flip(); });
      const go = () => { if (mode === 'add') flip(); else { s.shut(); open(id); } };
      return h('li', {}, h('div.rb', { role: 'button', tabindex: '0', onclick: go, onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) go(); } },
        badge(id), h('div.nm', {}, h('b', {}, i.ticker), h('small', {}, `${i.base}${i.quote ? ' / ' + i.quote : ''}`)),
        h('div.pr', {}, h('small', {}, i.exName), h('small', {}, EX[i.ex].kind)), b));
    }));
  };
  inp.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(paint, 70); });
  paintChips(); paint();
  loadSymbols(l => { list = l; paint(); }).then(l => { list = l; busy = false; paint(); });
  inp.focus();
}
