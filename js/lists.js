// Списки спостереження та пошук символів.
import { load, save } from './store.js';
import { tr } from './i18n.js';
import { info, validId, subQuote, fetchQuote, loadSymbols, searchSymbols, EX } from './data.js';
import { h, btn, icon, sheet, ask, confirmSheet, toast, desk } from './ui.js';
import { badge } from './logos.js';

const DEF = [{ id: 'l1', name: tr('Мій список'), items: ['bf:BTCUSDT', 'bf:ETHUSDT', 'bf:SOLUSDT', 'bf:BNBUSDT', 'bf:XAUUSDT', 'bf:CLUSDT', 'bf:NVDAUSDT', 'bf:TSLAUSDT'] }];
let lists, curId, open, editing = false, live = false;
/** Назва, кнопки й рядки — окремі елементи: на телефоні вони у шторці, на широкому екрані збоку від графіка. */
export const ttl = h('div.lt'), acts = h('div.la'), body = h('div');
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

export function init(onOpen) {
  open = onOpen;
  boot(); render();
}
/** Сусід відкритого символу в списку; якщо самого символу там нема — перший. */
export const near = d => { const all = cur().items, i = all.indexOf(active); return all[i < 0 ? 0 : i + d]; };
/** Відкритий символ видно одразу, навіть у довгому списку. id — куди щойно перейшли стрілкою. */
export function reveal(id) {
  if (id) return rowsById.get(id)?.el.scrollIntoView({ block: 'nearest' });
  const el = rowsById.get(active)?.el, box = body.parentNode, y = el && el.offsetTop - box.offsetTop;
  if (el && y + el.offsetHeight > box.clientHeight) box.scrollTop = y - (box.clientHeight - el.offsetHeight) / 2;
}
export function finish() { if (editing) { editing = false; render(); } }

export function render() {
  const l = cur();
  rowsById.clear();
  ttl.replaceChildren(editing ? h('b.ttl', {}, l.name) : h('button.ttl', { type: 'button', onclick: pickList }, h('b', {}, l.name), icon('down')));
  acts.replaceChildren(...(editing ? [h('button.txt', { type: 'button', onclick: finish }, tr('Готово'))] : [
    btn('search', tr('Пошук символу'), () => search('open')), btn('plus', tr('Додати символ'), () => search('add')),
    ...(l.items.length ? [btn('pencil', tr('Редагувати список'), () => { editing = true; render(); })] : []),
  ]));
  body.replaceChildren(l.items.length ? h('ul.wl' + (editing ? '.edit' : ''), {}, l.items.map(row))
    : h('div.empty', {}, h('p', {}, tr('У списку ще нічого немає.')), h('button.main', { type: 'button', onclick: () => search('add') }, tr('Додати символ'))));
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
  const face = h('div.rb', { role: 'button', tabindex: '0' }, badge(id),
    h('div.nm', {}, h('b', {}, s.ticker), h('small', {}, `${s.oil ? s.oil.name + ' · ' : ''}${s.exName} · ${s.kind}`)), h('div.pr', {}, price, chg));
  const del = () => { const l = cur(), i = l.items.indexOf(id); put(id, l.id, false); toast(tr('{0} прибрано', s.ticker), tr('Повернути'), () => { l.items.splice(i, 0, id); store(); render(); }); };
  const el = h('li', {},
    editing ? h('button.ib', { type: 'button', 'aria-label': tr('Прибрати {0}', s.ticker), onclick: del }, icon('minus')) : h('button.del', { type: 'button', tabindex: '-1', 'aria-hidden': 'true', onclick: del }, icon('trash')),
    face, editing && h('span.drag', { 'aria-hidden': 'true' }, icon('drag')));
  rowsById.set(id, { el, price, chg });
  if (editing) { dragSort(el, id); return el; }
  swipe(el, face);
  const go = () => { if (el.classList.contains('open')) el.classList.remove('open'); else open(id); };
  face.addEventListener('click', e => { if (!face.swiped) go(e); face.swiped = false; });
  face.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  return el;
}

/** Змахнути рядок ліворуч — з’явиться «видалити». */
function swipe(el, face) {
  let s = null;
  face.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') s = { x: e.clientX, y: e.clientY, on: false, was: el.classList.contains('open') ? -72 : 0 }; face.swiped = false; });
  face.addEventListener('pointermove', e => {
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { s = null; return; }
      if (Math.abs(dx) < 8) return;
      s.on = true; face.setPointerCapture(e.pointerId); face.swiped = true;
      body.querySelectorAll('.wl .open').forEach(o => o !== el && o.classList.remove('open'));
      el.classList.add('slide');
    }
    s.dx = Math.max(-110, Math.min(0, s.was + dx));
    face.style.transform = `translateX(${s.dx}px)`;
  });
  const end = () => {
    if (s?.on) { face.style.transform = ''; el.classList.remove('slide'); el.classList.toggle('open', s.dx < -40); }
    s = null;
  };
  face.addEventListener('pointerup', end);
  face.addEventListener('pointercancel', end);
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
  const s = sheet(tr('Списки'), box, { at: ttl });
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
export function addTo(id, at) {
  const box = h('div'), s = sheet(tr('{0} у списках', info(id).ticker), box, { at });
  const paint = () => box.replaceChildren(
    ...listsWith(id).map(l => h('button.row', { type: 'button', 'aria-pressed': String(l.on), onclick: () => { put(id, l.id, !l.on); paint(); } }, h('span', {}, l.name), h('span.sp'), l.on && icon('check'))),
    h('button.row.add', { type: 'button', onclick: async () => { const l = await newList(); if (l) { put(id, l.id); s.shut(); } } }, icon('plus'), h('span', {}, tr('Створити список'))));
  paint();
}

// ------------------------------------------------------------------ пошук

const CHIPS = [[tr('Усі'), null], [tr('Binance ф’ючерси'), ['bf']], [tr('Binance спот'), ['bn']], ['Bybit', ['by', 'bs']], ['OKX', ['ok', 'os']], ['Bitstamp', ['bt']]];

// та сама клавіша на українській і англійській розкладці: «иес» — це набране не тією розкладкою BTC
const QWERTY = Object.fromEntries([...'ЙЦУКЕНГШЩЗФІЫВАПРОЛДЯЧСМИТЬ'].map((c, i) => [c, 'QWERTYUIOPASSDFGHJKLZXCVBNM'[i]]));
const latin = q => q.toUpperCase().replace(/[А-ЯІ]/g, c => QWERTY[c] ?? c);

/** mode: 'open' — торкання відкриває графік; 'add' — додає у список. typed — літера, з якої почали набирати на клавіатурі. */
export function search(mode, typed = '') {
  let list = [], ex = null, busy = true, timer, at = 0;
  const inp = h('input', { type: 'search', placeholder: tr('Пошук'), autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': tr('Пошук символу') });
  const chips = h('div.chips'), res = h('ul.wl.find');
  const s = sheet(mode === 'add' ? tr('Додати символ') : tr('Пошук символу'), [h('div.sbox', {}, icon('search'), inp), chips, res], { full: true });
  const paintChips = () => chips.replaceChildren(...CHIPS.map(([t, f]) => h('button' + (f === ex ? '.on' : ''), { type: 'button', 'aria-pressed': String(f === ex), onclick: () => { ex = f; paintChips(); paint(); } }, t)));
  const paint = () => {
    let found = searchSymbols(list, inp.value, ex);
    if (!found.length) found = searchSymbols(list, latin(inp.value), ex);
    at = 0;
    if (!found.length) return res.replaceChildren(h('li.note', {}, busy ? tr('Завантажую символи…') : list.length ? tr('Нічого не знайдено') : tr('Біржі не відповідають. Перевір мережу й відкрий пошук ще раз.')));
    res.replaceChildren(...found.map(({ id }) => {
      const i = info(id), mk = () => icon(has(id) ? 'check' : 'plus');
      const b = h('button.ib' + (has(id) ? '.on' : ''), { type: 'button', 'aria-label': tr('{0} у список', i.ticker) }, mk());
      const flip = () => { put(id, undefined, !has(id)); b.classList.toggle('on', has(id)); b.replaceChildren(mk()); };
      b.addEventListener('click', e => { e.stopPropagation(); flip(); });
      const go = () => { if (mode === 'add') flip(); else { s.shut(); open(id); } };
      return h('li', {}, h('div.rb', { role: 'button', tabindex: '0', onclick: go, onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) go(); } },
        badge(id, true), h('div.nm', {}, h('b', {}, i.ticker), h('small', {}, `${i.oil ? i.oil.name + ' · ' : ''}${i.base}${i.quote ? ' / ' + i.quote : ''}`)),
        h('div.pr', {}, h('small', {}, i.exName), h('small', {}, EX[i.ex].kind)), b));
    }));
    if (desk()) step(0);
  };
  /** Клавіатура десктопа: стрілки ведуть по знайденому, Enter відкриває, Esc закриває пошук. */
  const step = d => {
    const row = res.children[at + d];
    if (!row?.querySelector('.rb')) return;
    res.children[at]?.classList.remove('act'); row.classList.add('act'); at += d;
    if (d) row.scrollIntoView({ block: 'nearest' });
  };
  inp.addEventListener('keydown', e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!desk() || e.isComposing || !d && !['Enter', 'Escape'].includes(e.key)) return;
    e.preventDefault();
    if (d) return step(d);
    if (e.key === 'Escape') return s.shut(); // інакше перший Esc лише стирає набране
    if (timer) { clearTimeout(timer); timer = 0; paint(); } // набрали й одразу Enter: список іще не встиг оновитись
    res.children[at]?.querySelector('.rb')?.click();
  });
  inp.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; paint(); }, 70); });
  inp.value = typed;
  paintChips(); paint();
  loadSymbols(l => { list = l; paint(); }).then(l => { list = l; busy = false; paint(); });
  inp.focus({ preventScroll: true }); // поле вже вгорі екрана: без цього iPhone підіймає сторінку, і поля не видно
}
