// Дрібні будівельні блоки інтерфейсу.
import { tr } from './i18n.js';

const I = {
  list: '<path d="M5 7h18M5 14h18M5 21h12"/>',
  chart: '<path d="M8 5v4M8 17v6M20 4v5M20 17v4"/><rect x="5.5" y="9" width="5" height="8" rx=".5"/><rect x="17.5" y="9" width="5" height="8" rx=".5"/>',
  menu: '<path d="M5 8h18M5 14h18M5 20h18"/>',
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

export const btn = (ic, label, onclick, cls = '') => h('button.ib' + cls, { type: 'button', 'aria-label': label, title: label, onclick }, icon(ic));

/** Шторка знизу. <dialog> сам закривається кнопкою «Назад» на Android і Esc. */
export function sheet(title, body, { full = false, onClose, tools } = {}) {
  const d = h('dialog.sheet' + (full ? '.full' : ''));
  const close = () => { if (d.open) d.close(); };
  const head = h('header', {}, h('i.grip'), h('b', {}, title), h('span.sp'), tools, btn('close', tr('Закрити'), close));
  d.append(head, h('div.sb', {}, body));
  // закриваємо лише дотиком, який почався на затемненні: інакше шторку гасить той самий дотик, що її відкрив
  let armed = false;
  d.addEventListener('pointerdown', e => { armed = e.target === d; });
  d.addEventListener('click', e => { if (armed && e.target === d) close(); });
  d.addEventListener('close', () => { d.remove(); onClose?.(); });
  let y0 = null;
  head.addEventListener('pointerdown', e => { if (!e.target.closest('button')) { y0 = e.clientY; head.setPointerCapture(e.pointerId); } });
  head.addEventListener('pointermove', e => { if (y0 !== null) d.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  const up = e => {
    if (y0 === null) return;
    const dy = e.clientY - y0; y0 = null; d.style.transform = '';
    if (dy > 70) close();
  };
  head.addEventListener('pointerup', up);
  head.addEventListener('pointercancel', up);
  document.body.append(d);
  d.showModal();
  d.shut = close;
  return d;
}

/**
 * Вертикальний свайп по кнопці перебирає сусідні варіанти: вгору — далі, вниз — назад.
 * get() → {items: [{id, label, sub, icon}], i}; вибір застосовується, коли палець відпущено.
 * Під кнопкою місця мало, тому крок униз стискається під нього, а біля краю екрана перебір іде сам.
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
    const tick = () => { if (!s?.items[s.n + dir]) return; s.auto += dir; set(); s.timer = setTimeout(tick, 130); };
    if (dir) s.timer = setTimeout(tick, 260);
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
  el.addEventListener('pointerdown', e => { eat = false; if (!e.button) s = { y: e.clientY, p: e.pointerId }; });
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
    roll(e.clientY > innerHeight - EDGE ? -1 : e.clientY < EDGE ? 1 : 0);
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
  el.addEventListener('click', e => { if (eat) { eat = false; e.stopImmediatePropagation(); } }, true);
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

let tt;
export function toast(text, action, fn) {
  document.querySelector('.toast')?.remove();
  const t = h('div.toast', { role: 'status' }, h('span', {}, text), action && h('button', { type: 'button', onclick: () => { t.remove(); fn(); } }, action));
  // поверх відкритої шторки, якщо вона є
  (document.querySelector('dialog[open]') ?? document.body).append(t);
  clearTimeout(tt);
  tt = setTimeout(() => t.remove(), action ? 6000 : 2600);
}

export const segmented = (opts, val, onpick, label) => {
  const box = h('div.seg', { role: 'group', 'aria-label': label });
  const paint = v => box.replaceChildren(...opts.map(([k, t]) => h('button' + (k === v ? '.on' : ''), { type: 'button', 'aria-pressed': String(k === v), onclick: () => { paint(k); onpick(k); } }, t)));
  paint(val);
  return box;
};

export const toggle = (label, on, onchange) => {
  const c = h('input', { type: 'checkbox', role: 'switch' });
  c.checked = on;
  c.addEventListener('change', () => onchange(c.checked));
  return h('label.row.tog', {}, h('span', {}, label), c);
};
