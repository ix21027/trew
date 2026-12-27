// Дрібні будівельні блоки інтерфейсу.
import { tr } from './i18n.js';
import { COARSE } from './tools.js';

const wide = matchMedia('(min-width: 900px)');
/** Друга половина розділеного екрана — той самий застосунок у вікні без панелей. PAIR — те, чим головна сторінка з ним ділиться; на самій головній null. */
export const PAIR = frameElement?.trew ?? null;
/** Десктоп — широке вікно, яким керують мишею. Телефон боком і планшет мають звичайну нижню панель. */
export const desk = () => !!PAIR || (wide.matches && !COARSE);

const I = {
  list: '<path d="M5 7h18M5 14h18M5 21h12"/>',
  two: '<rect x="4.5" y="7" width="19" height="14" rx="1.5"/><path d="M14 7v14"/>',
  plus: '<path d="M14 6v16M6 14h16"/>',
  check: '<path d="m6 14.5 5.5 5.5L22 8.5"/>',
  search: '<circle cx="12.5" cy="12.5" r="7"/><path d="m18 18 5.5 5.5"/>',
  close: '<path d="m7 7 14 14M21 7 7 21"/>',
  down: '<path d="m8 11.5 6 6 6-6"/>',
  pencil: '<path d="M6 22.2 7.2 17 18.8 5.4a1.6 1.6 0 0 1 2.3 0l1.5 1.5a1.6 1.6 0 0 1 0 2.3L11 20.8zM16.6 7.6l3.8 3.8"/>',
  fx: '<path d="M4 20.5 9.5 13l4 4L23.5 6"/><path d="M17.5 6h6v6"/>',
  undo: '<path d="M10.5 7 6 11.5l4.5 4.5"/><path d="M6.5 11.5H17a5 5 0 0 1 0 10h-4"/>',
  redo: '<path d="m17.5 7 4.5 4.5-4.5 4.5"/><path d="M21.5 11.500H11a5 5 0 0 0 0 10h4"/>',
  dots: '<g fill="currentColor" stroke="none"><circle cx="6.5" cy="14" r="1.7"/><circle cx="14" cy="14" r="1.7"/><circle cx="21.5" cy="14" r="1.7"/></g>',
  magnet: '<path d="M7 5.500v9a7 7 0 0 0 14 0v-9h-4.500v9a2.5 2.5 0 0 1-5 0v-9z"/><path d="M7 10h4.500M16.5 10H21"/>',
  trash: '<path d="M6 8h16M11 8V5.500h6V8M8 8l1 14.500h10L20 8M12 12v6.500M16 12v6.5"/>',
  star: '<path d="m14 5.200 2.700 5.600 6.100.8-4.500 4.300 1.100 6.100-5.400-3-5.400 3 1.100-6.100-4.500-4.300 6.100-.8z"/>',
  lock: '<rect x="7" y="12.5" width="14" height="10" rx="1.5"/><path d="M10 12.500V9a4 4 0 0 1 8 0v3.5"/>',
  unlock: '<rect x="7" y="12.5" width="14" height="10" rx="1.5"/><path d="M10 12.500V9a4 4 0 0 1 7.6-1.7"/>',
  gear: '<path d="M5 9h11M21 9h2M5 19h2M12 19h11"/><circle cx="18.5" cy="9" r="2.5"/><circle cx="9.5" cy="19" r="2.5"/>',
  eye: '<path d="M3.5 14S7.5 7.5 14 7.5 24.5 14 24.5 14 20.5 20.5 14 20.5 3.5 14 3.5 14z"/><circle cx="14" cy="14" r="3"/>',
  eyeoff: '<path d="M3.5 14S7.5 7.5 14 7.5 24.5 14 24.5 14 20.5 20.5 14 20.5 3.5 14 3.5 14z" opacity=".55"/><path d="M6 22 22 6"/>',
  copy: '<rect x="10" y="10" width="12" height="12" rx="1.5"/><path d="M18 10V7.500A1.5 1.5 0 0 0 16.5 6h-9A1.5 1.5 0 0 0 6 7.500v9A1.5 1.5 0 0 0 7.5 18H10"/>',
  drag: '<path d="M6 10.500h16M6 17.500h16"/>',
  minus: '<circle cx="14" cy="14" r="9" fill="#f23645" stroke="none"/><path d="M10 14h8" stroke="#fff" stroke-width="2"/>',
  // інструменти
  trend: '<path d="M7.5 20.5 20.5 7.5"/><circle cx="6" cy="22" r="1.8"/><circle cx="22" cy="6" r="1.8"/>',
  ray: '<path d="M7.5 20.5 24 4"/><circle cx="6" cy="22" r="1.8"/><circle cx="14.5" cy="13.5" r="1.8" fill="var(--bg)"/>',
  ext: '<path d="M3.5 24.5 24.5 3.5"/><circle cx="10" cy="18" r="1.8" fill="var(--bg)"/><circle cx="18" cy="10" r="1.8" fill="var(--bg)"/>',
  hline: '<path d="M4 14h20"/><circle cx="14" cy="14" r="1.8" fill="var(--bg)"/>',
  hray: '<path d="M8 14h17"/><circle cx="6" cy="14" r="1.8"/>',
  vline: '<path d="M14 4v20"/><circle cx="14" cy="14" r="1.8" fill="var(--bg)"/>',
  channel: '<path d="M5 17 18 4M10 24 23 11"/><path d="M7.5 20.5 20.5 7.5" stroke-dasharray="2 2"/>',
  fib: '<path d="M4 6h20M4 12h20M4 17h20M4 22h20"/><path d="M8 22 20 6" stroke-dasharray="2 2"/>',
  fib2: '<path d="M4 4.500h20M4 9h20M4 19h20M4 23.500h20"/><path d="M4 14h20" stroke-width="2.6"/>',
  fibext: '<path d="M12 5h12M12 10h12M12 15h12"/><path d="m4 22 6-9 4 8" stroke-dasharray="2 2"/>',
  fork: '<path d="M4 22 24 10M12 7l9 14M12 7l11-3.500M21 21l4-2"/>',
  gann: '<path d="M5 6h18v16H5zM5 14h18M14 6v16M5 22 23 6"/>',
  vp: '<path d="M6 4v20"/><path d="M6 7h6M6 11.500h11M6 16h16M6 20.500h8" stroke-width="2.6"/>',
  vwap: '<path d="M5 18c5 0 5-8 10-8s4 5 9 5"/><circle cx="5" cy="18" r="1.8" fill="var(--bg)"/><path d="M8 23v-2M12 23v-4M16 23v-3M20 23v-5"/>',
  long: '<path d="M5 5h18v11H5zM5 16v6h18v-6"/><path d="M14 13V8M11.500 10.500 14 8l2.500 2.5"/>',
  short: '<path d="M5 6h18v6H5zM5 12v11h18V12"/><path d="M14 15v5M11.500 17.500 14 20l2.500-2.5"/>',
  measure: '<path d="M6 6h16v16H6z" stroke-dasharray="2 2"/><path d="M14 19V9M11 12l3-3 3 3"/>',
  rect: '<rect x="5.5" y="8" width="17" height="12"/>',
  ellipse: '<ellipse cx="14" cy="14" rx="9.5" ry="6.5"/>',
  tri: '<path d="M14 6 23 21.500H5z"/>',
  arrow: '<path d="M6 22 21.5 6.500M12.5 6.500h9v9"/>',
  brush: '<path d="M4.5 19c3-9 6-10 7-6s2.5 7 5 3 3-8 7-8"/>',
  text: '<path d="M7 9V6.500h14V9M14 6.500v15M11 21.500h6"/>',
};
export const icon = name => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 28 28');
  s.setAttribute('class', 'i');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = I[name];
  return s;
};

/** h('div.cls', {onclick, title}, ...діти) — текст завжди лягає як текст, не як HTML. */
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
  return el;
}

export const COLORS = ['#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63', '#ffffff', '#b2b5be', '#787b86', '#434651', '#000000', '#80cbc4'];

export const btn = (ic, label, onclick, cls = '') => h('button.ib' + cls, { type: 'button', 'aria-label': label, title: label, onclick }, icon(ic));

/**
 * Меню на десктопі висить біля своєї кнопки at: під верхньою панеллю, праворуч від смуги, над тим, що внизу; або стоїть у точці at — [x, y]. Графік під ним не темніє.
 * Повертає move(dx, dy): меню можна відтягти за заголовок, і далі воно стоїть там, де його лишили.
 */
function hang(d, at) {
  let pos = Array.isArray(at) ? at : null, r = pos ? { top: pos[1], bottom: pos[1] - 6 } : at.getBoundingClientRect();
  const side = !pos && at.closest('#rail'), up = !pos && !side && r.top > innerHeight / 2;
  const put = () => {
    const W = innerWidth - d.offsetWidth - 8, H = innerHeight - 8;
    const [x, y] = pos ?? [side ? r.right + 10 : r.left, side ? Math.min(r.top, H - d.offsetHeight) : up ? r.top - 6 - d.offsetHeight : r.bottom + 6];
    const v = { x: Math.max(8, Math.min(W, x)), y: Math.max(8, Math.min(H - 40, y)), h: side ? H - 8 : up ? r.top - 14 : H - r.bottom - 6 };
    if (pos) pos = [v.x, v.y];
    for (const k in v) d.style.setProperty('--' + k, Math.round(v[k]) + 'px');
  };
  const again = () => { if (at.isConnected) r = at.getBoundingClientRect(); put(); }, size = new ResizeObserver(put);
  put(); size.observe(d); addEventListener('resize', again);
  d.addEventListener('close', () => { size.disconnect(); removeEventListener('resize', again); });
  return (dx, dy) => { const [x, y] = pos ?? [d.offsetLeft, d.offsetTop]; pos = [x + dx, y + dy]; put(); };
}

/** Шторка знизу, а на десктопі — меню біля at: кнопки або точки (без at — вікно посередині); size — клас із шириною меню. title — текст або готовий елемент. <dialog> сам закривається кнопкою «Назад» на Android і Esc. */
export function sheet(title, body, { full = false, onClose, tools, at, size } = {}) {
  const hung = at && desk(), d = h('dialog.sheet' + (full ? '.full' : '') + (hung ? '.pop' : '') + (hung && size ? '.' + size : ''));
  const close = () => { if (d.open) d.close(); };
  const head = h('header', {}, h('i.grip'), title instanceof Node ? title : h('b', {}, title), h('span.sp'), tools, btn('close', tr('Закрити'), close));
  d.append(head, h('div.sb', {}, body));
  // закриваємо лише дотиком, який почався на затемненні: інакше шторку гасить той самий дотик, що її відкрив
  let armed = false;
  d.addEventListener('pointerdown', e => { armed = e.target === d; });
  d.addEventListener('click', e => {
    if (!armed || e.target !== d) return;
    close();
    // кнопка панелі одразу робить свою справу, а та, що відкрила це меню, лише закриває його
    const b = at && document.elementFromPoint(e.clientX, e.clientY)?.closest('#tools button, #rail button');
    if (b && b !== at) b.click();
  });
  d.addEventListener('close', () => {
    document.body.append(...d.querySelectorAll('.toast')); d.remove();
    if (d.at && ![...document.querySelectorAll('dialog[open]')].some(x => x.at === d.at)) d.at.removeAttribute('aria-expanded'); // з «⋯» могли вже перейти в меню від тієї самої кнопки
    onClose?.();
  });
  if (at instanceof Element) { d.at = at; at.setAttribute('aria-expanded', 'true'); }
  // тягнути можна за весь заголовок, також за кнопки: дотик стає змахом після 12 px
  let y0 = null, x0 = 0, drag = false, move = null, room = 0;
  head.addEventListener('pointerdown', e => { y0 = e.clientY; x0 = e.clientX; drag = false; });
  head.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !e.buttons) y0 = null; // кнопку миші відпустили поза заголовком
    if (y0 === null) return;
    const dy = e.clientY - y0;
    if (desk()) {
      if (!move || !drag && Math.hypot(e.clientX - x0, dy) < 6) return;
      if (!drag) { drag = true; head.setPointerCapture(e.pointerId); }
      move(e.clientX - x0, dy); x0 = e.clientX; y0 = e.clientY;
      return;
    }
    if (!drag && dy >= 12) {
      drag = true; head.setPointerCapture(e.pointerId);
      room = full ? Infinity : Math.max(0, document.querySelector('#tools').getBoundingClientRect().top - d.getBoundingClientRect().bottom);
    }
    if (drag) { d.style.transform = `translateY(${Math.max(0, dy)}px)`; d.style.clipPath = `inset(0 0 ${Math.max(0, dy - room)}px)`; } // на панель шторка не заходить
  });
  const up = e => {
    if (y0 === null) return;
    const dy = e.clientY - y0; y0 = null; d.style.transform = d.style.clipPath = '';
    if (drag && dy > 70 && !desk()) close();
  };
  head.addEventListener('pointerup', up);
  head.addEventListener('pointercancel', up);
  document.body.append(d);
  d.showModal();
  if (hung) move = hang(d, at);
  d.tabIndex = -1; d.focus({ preventScroll: true }); // інакше фокус дістає перша кнопка, і iPhone малює навколо неї рамку
  d.shut = close;
  return d;
}

/**
 * Вертикальний свайп по кнопці перебирає сусідні варіанти: вгору — далі, вниз — назад.
 * get() → {items: [{id, label, sub, icon}], i}; вибір застосовується, коли палець відпущено.
 * Під кнопкою місця мало, тому крок униз стискається під нього, а нижче перебір іде сам.
 * Де вміщується лише один крок (панель біля самого краю), перебір удвічі повільніший: щоб встигнути відпустити на першому.
 */
export function swipePick(el, get, onpick) {
  const START = 14, STEP = 34, TIGHT = 12, EDGE = 26, SLACK = 3;
  let s = null, eat = false;
  // скільки кроків дає зсув d (вгору — додатний)
  const steps = d => {
    if (d >= 0) return d < START ? 0 : 1 + Math.floor((d - START) / STEP);
    const v = Math.min(-d, s.room);
    return v < TIGHT ? 0 : -1 - Math.floor((v - TIGHT) / s.down);
  };
  const set = () => {
    const n = Math.max(0, Math.min(s.items.length - 1, s.i + s.k + s.auto));
    if (n !== s.n) { s.n = n; paint(); navigator.vibrate?.(5); }
  };
  const roll = dir => { // палець біля краю: далі перебираємо за часом
    if (s.dir === dir) return;
    clearTimeout(s.timer); s.dir = dir;
    const pace = dir < 0 && s.room < 2 * TIGHT ? 2 : 1;
    const tick = () => { if (!s?.items[s.n + dir]) return; s.auto += dir; set(); s.timer = setTimeout(tick, 130 * pace); };
    if (dir) s.timer = setTimeout(tick, 260 * pace);
  };
  el.classList.add('swipe');
  const paint = () => {
    s.pop.replaceChildren(...[-2, -1, 0, 1, 2].map(d => {
      const it = s.items[s.n + d];
      return h('div' + (d ? '' : '.on'), {}, it && h('b', {}, it.icon && icon(it.icon), it.label), it?.sub && h('small', {}, it.sub));
    }));
    // край до краю з кнопкою з того боку, де вона стоїть, і не далі за край екрана
    const r = el.getBoundingClientRect(), w = s.pop.offsetWidth, x = r.left + r.right > innerWidth ? r.right - w : r.left;
    s.pop.style.left = `${Math.max(8, Math.min(innerWidth - 8 - w, x))}px`;
  };
  el.addEventListener('pointerdown', e => { eat = false; if (!e.button && !desk()) s = { y: e.clientY, p: e.pointerId }; }); // на десктопі все вибране й так на панелі
  el.addEventListener('pointermove', e => {
    if (!s || e.pointerId !== s.p) return;
    const d = s.y - e.clientY;
    if (!s.pop) {
      if (Math.abs(d) < 10) return;
      Object.assign(s, get(), { k: 0, auto: 0, dir: 0 }); s.n = s.i;
      s.room = Math.max(TIGHT + SLACK, innerHeight - EDGE - s.y);
      s.down = Math.max(TIGHT, Math.min(STEP, (s.room - TIGHT - SLACK) / Math.max(1, s.i - 1)));
      el.setPointerCapture(e.pointerId);
      s.pop = h('div.wheel', { 'aria-hidden': 'true', style: `bottom:${innerHeight - el.getBoundingClientRect().top + 8}px` });
      document.body.append(s.pop); paint();
    }
    const k = steps(d), g = Math.sign(k - s.k);
    if (g && steps(Math.max(d, -s.room) - g * SLACK) !== s.k) { s.k = k; set(); } // запас, щоб вибір не стрибав під пальцем
    roll(-d > s.room ? -1 : d > 0 && e.clientY < EDGE ? 1 : 0);
  });
  const end = e => {
    if (!s || e.pointerId !== s.p) return;
    const { pop, items, i, n } = s; clearTimeout(s.timer); s = null;
    if (!pop) return;
    pop.remove(); eat = true;
    if (e.type === 'pointerup' && n !== i) onpick(items[n].id);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('click', e => { if (eat && e.isTrusted) e.stopImmediatePropagation(); eat = false; }, true); // програмний клік приходить від шторки, яку закрив дотик до цієї кнопки
}

/** Рядок тексту від людини; null — скасовано. */
export function ask(title, value = '', ok = tr('Готово')) {
  return new Promise(res => {
    let out = null;
    const inp = h('input', { type: 'text', maxlength: '80', enterkeyhint: 'done', 'aria-label': title });
    inp.value = value;
    const f = h('form.ask', {}, inp, h('button.main', { type: 'submit' }, ok));
    const s = sheet(title, f, { onClose: () => res(out) });
    f.addEventListener('submit', e => { e.preventDefault(); out = inp.value.trim() || null; s.shut(); });
    inp.focus(); inp.select();
  });
}

export function confirmSheet(title, ok) {
  return new Promise(res => {
    let out = false;
    const s = sheet(title, h('div.ask', {}, h('button.main.red', { type: 'button', onclick: () => { out = true; s.shut(); } }, ok)), { onClose: () => res(out) });
  });
}

/** Вибір одного з варіантів; null — скасовано. */
export function choose(title, opts) {
  return new Promise(res => {
    let out = null;
    const s = sheet(title, opts.map(([k, t]) => h('button.row', { type: 'button', onclick: () => { out = k; s.shut(); } }, h('span', {}, t))), { onClose: () => res(out) });
  });
}

/**
 * Віконце над графіком: графік видно, і ним можна далі рухати. Тягнеться за заголовок, згортається до нього самого.
 * place — де стояло минулого разу, [x, y]; onplace — запам’ятати нове місце.
 */
export function floating(host, label, head, body, { place, onplace, onClose } = {}) {
  const el = h('section.win', { role: 'dialog', 'aria-label': label });
  let at = place, s = null, eat = false;
  const put = () => { // не далі за край, хоч би як повернули телефон
    const W = host.clientWidth - el.offsetWidth, H = host.clientHeight - el.offsetHeight, [x, y] = at ?? [W / 2, H - 86]; // унизу посередині, над панеллю виділеної фігури
    el.style.left = `${Math.max(0, Math.min(W - 4, Math.max(4, x)))}px`; el.style.top = `${Math.max(0, Math.min(H - 4, Math.max(4, y)))}px`;
  };
  const close = () => { drop(); size.disconnect(); el.remove(); onClose?.(); };
  const folded = on => { const name = el.classList.toggle('fold', on) ? tr('Розгорнути') : tr('Згорнути'); fold.title = name; fold.setAttribute('aria-label', name); put(); }, fold = btn('down', tr('Згорнути'), () => folded());
  const top = h('header', {}, head, h('span.sp'), fold, btn('close', tr('Закрити'), close));
  el.append(top, h('div.wb', {}, body));
  // тягнути можна й за кнопки заголовка: дотик стає перетягуванням після 6 px. Слухаємо вікно: швидка миша вилітає із заголовка раніше
  const move = e => {
    if (e.pointerId !== s?.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on && Math.hypot(dx, dy) < 6) return;
    if (!s.on) { s.on = true; top.setPointerCapture(e.pointerId); }
    at = [s.l + dx, s.t + dy]; put();
  };
  const end = e => {
    if (e.pointerId !== s?.id) return;
    if (s.on) { eat = true; at = [el.offsetLeft, el.offsetTop]; onplace?.(at); }
    drop();
  };
  const ears = [['pointermove', move], ['pointerup', end], ['pointercancel', end]], drop = () => { s = null; for (const [n, f] of ears) removeEventListener(n, f); };
  top.addEventListener('pointerdown', e => {
    eat = false;
    if (e.button) return;
    s = { x: e.clientX, y: e.clientY, l: el.offsetLeft, t: el.offsetTop, id: e.pointerId, on: false };
    for (const [n, f] of ears) addEventListener(n, f);
  });
  top.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); // інакше Chrome вважає кінець перетягування гортанням і ковтає дотик одразу після нього
  top.addEventListener('click', e => { if (eat) { eat = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  const size = new ResizeObserver(put);
  host.append(el); put(); size.observe(host); size.observe(el);
  el.tabIndex = -1; el.focus({ preventScroll: true });
  el.shut = close;
  el.fold = () => { at = [el.offsetLeft, el.offsetTop]; folded(true); }; // заголовок лишається там, де був
  return el;
}

/** Підпис праворуч від кнопок смуги: на відміну від title, з’являється одразу і може мати свою кнопку. of(кнопка) — що в ньому стоїть. */
export function labels(bar, of) {
  let tip = null, now = null, t;
  const hide = () => { clearTimeout(t); tip?.remove(); tip = now = null; }, leave = () => { clearTimeout(t); t = setTimeout(hide, 160); };
  bar.addEventListener('pointerover', e => {
    const b = e.target.closest('button');
    clearTimeout(t);
    if (!b || b === now) return;
    hide(); now = b;
    const r = b.getBoundingClientRect();
    tip = h('div.tip', { style: `left:${r.right + 6}px;top:${r.top + r.height / 2}px`, onpointerenter: () => clearTimeout(t), onpointerleave: leave, onclick: hide }, of(b));
    document.body.append(tip);
  });
  bar.addEventListener('pointerleave', leave);
  bar.addEventListener('click', hide); bar.addEventListener('scroll', hide);
}

let tt;
export function toast(text, action, fn) {
  document.querySelector('.toast')?.remove();
  const t = h('div.toast', { role: 'status' }, h('span', {}, text), action && h('button', { type: 'button', onclick: () => { t.remove(); fn(); } }, action));
  // поверх відкритої шторки, якщо вона є
  ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(t);
  clearTimeout(tt);
  tt = setTimeout(() => t.remove(), action ? 6000 : 2600);
}

export const segmented = (opts, val, onpick, label) => {
  const box = h('div.seg', { role: 'group', 'aria-label': label });
  const paint = v => box.replaceChildren(...opts.map(([k, t]) => h('button' + (k === v ? '.on' : ''), { type: 'button', 'aria-pressed': String(k === v), onclick: () => { paint(k); onpick(k); } }, t)));
  paint(val);
  return box;
};

/** Значення з ряду opts кнопками «менше» й «більше»; name — як його показати. */
export const stepper = (opts, val, onpick, label, name = String) => {
  let i = Math.max(0, opts.indexOf(val));
  const out = h('output');
  const step = (d, sign, say) => h('button', { type: 'button', 'aria-label': `${label}: ${say}`, onclick: () => { i += d; paint(); onpick(opts[i]); } }, sign);
  const less = step(-1, '−', tr('Менше')), more = step(1, '+', tr('Більше'));
  const paint = () => { out.textContent = name(opts[i]); less.disabled = !i; more.disabled = i === opts.length - 1; };
  paint();
  return h('div.seg.step', { role: 'group', 'aria-label': label }, less, out, more);
};

export const toggle = (label, on, onchange) => {
  const c = h('input', { type: 'checkbox', role: 'switch' });
  c.checked = on;
  c.addEventListener('change', () => onchange(c.checked));
  return h('label.row.tog', {}, h('span', {}, label), c);
};
