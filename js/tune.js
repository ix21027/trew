// Віконце налаштувань трендових і автофібоначчі: стоїть над графіком, не закриває його, і кожна зміна видна одразу.
import { tr, locale } from './i18n.js';
import { tfOf } from './data.js';
import { h, segmented, stepper, toggle, floating, COLORS } from './ui.js';
import { tuned, turn, gridsOf, levelsOf, shownLevels, TYPES, GAPS, BACK, MEET_TFS } from './auto.js';
import * as C from './chart.js';

const DIRS = [[0, tr('Усі')], [1, tr('Ріст')], [-1, tr('Спад')]], COUNT = Array.from({ length: 9 }, (_, i) => i + 1);
const row = (name, ...ctl) => h('div.fl', {}, h('span', {}, name), ...ctl);
const pct = (p, now) => `${p >= now ? '+' : '−'}${Math.abs((p / now - 1) * 100).toFixed(1)}%`;
/** 21 Oct 26: пробіли нерозривні, тож рядок із двома датами ламається лише на стрілці. */
const day = ts => { const d = new Date(ts); return [d.getUTCDate(), new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short' }).format(ts).replace('.', '').slice(0, 4), String(d.getUTCFullYear()).slice(2)].join('\u00a0'); };

let win = null, show = null; // відкрите віконце і перемикач його вкладок
/** ind — стан індикаторів застосунку, apply — зберегти його й перемалювати; tab — GRID чи TREND; place, onplace — де стояло віконце. */
export function openTune(tab, { ind, apply, place, onplace }) {
  if (win) return show(tab);
  const body = h('div'), tabs = h('div.seg', { role: 'tablist' });
  let live = null; // список того, що зараз на графіку
  const opt = () => tuned(ind.opt), set = (part, patch) => { const o = opt(); ind.opt = { ...o, [part]: { ...o[part], ...patch } }; apply(); };
  const power = (id, name) => toggle(name, !!ind[id], on => { turn(ind, id, on); apply(); was = state(); });
  /** Колір: дотик по зразку відкриває палітру під рядком. */
  const paint = (name, part, keys) => {
    const pal = h('div.sw', { role: 'group', hidden: true }), dots = keys.map(([k, title]) => h('button.dot', { type: 'button', title, 'aria-label': title, onclick: () => pick(k) }, h('i')));
    let now = null;
    const fill = () => { const o = opt()[part]; dots.forEach((d, i) => { d.firstChild.style.background = o[keys[i][0]]; d.setAttribute('aria-expanded', String(now === keys[i][0])); }); pal.replaceChildren(...(now ? COLORS.map(c => h('button' + (c === o[now] ? '.on' : ''), { type: 'button', style: `--c:${c}`, 'aria-label': c, onclick: () => { set(part, { [now]: c }); fill(); } })) : [])); };
    const pick = k => { now = now === k ? null : k; pal.hidden = !now; fill(); if (now) pal.scrollIntoView({ block: 'nearest' }); };
    fill();
    return [row(name, h('div.dots', {}, dots)), pal];
  };

  const fib = () => {
    const o = opt().fib, again = patch => { set('fib', patch); draw(); };
    const type = h('select', { 'aria-label': tr('Тип'), onchange: () => again({ type: type.value, lv: null }) }, TYPES.map(([k, name]) => h('option', { value: k }, `${name} · ${levelsOf(k).filter(l => l.on).length}`)));
    type.value = o.type;
    const chips = h('div.lvs', { role: 'group', 'aria-label': tr('Рівні') }), on = new Set(shownLevels(o).map(l => l.v));
    const all = h('button', { type: 'button', onclick: () => again({ lv: on.size ? [] : levelsOf(o.type).map(l => l.v) }) }), name = () => { all.textContent = on.size ? tr('Жодного') : tr('Усі'); };
    name();
    chips.append(all, ...levelsOf(o.type).map(({ v, c }) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(on.has(v)), style: `--c:${c}`, onclick: () => {
        if (!on.delete(v)) on.add(v);
        b.setAttribute('aria-pressed', String(on.has(v))); name();
        set('fib', { lv: levelsOf(o.type).map(l => l.v).filter(x => on.has(x)) });
      } }, String(v).replace('-', '−'));
      return b;
    }));
    const tfs = h('div.lvs', { role: 'group', 'aria-label': tr('Таймфрейми') }, MEET_TFS.map(id => h('button', { type: 'button', 'aria-pressed': String(o.tfs.includes(id)), onclick: () => {
      const next = MEET_TFS.filter(x => (x === id) !== opt().fib.tfs.includes(x));
      if (next.length > 1) again({ tfs: next, min: Math.min(opt().fib.min, next.length) }); // збіг буває щонайменше з двох
    } }, tfOf(id).label)));
    const color = h('div', { hidden: !o.one }, paint(tr('Колір'), 'fib', [['c', tr('Колір')]]));
    return [
      power('GRID', tr('Автофібоначчі')),
      row(tr('Показати'), segmented([['grid', tr('Сітки')], ['meet', tr('Збіги')], ['both', tr('Разом')]], o.show, show => again({ show }), tr('Показати'))),
      row(tr('Тип'), type), chips,
      row(tr('Останніх сіток'), stepper(COUNT, gridsOf(ind.GRID), n => { ind.GRID = [n]; apply(); was = state(); }, tr('Останніх сіток'))),
      o.show !== 'grid' && [
        h('h3', {}, tr('Збіги таймфреймів')), tfs,
        row(tr('Щонайменше'), segmented([2, 3, 4].filter(n => n <= o.tfs.length).map(n => [n, String(n)]), o.min, min => set('fib', { min }), tr('Щонайменше'))),
        row(tr('Допуск'), stepper(GAPS, o.gap, gap => set('fib', { gap }), tr('Допуск'), g => `${g}%`)),
      ],
      row(tr('Напрям'), segmented(DIRS, o.dir, dir => set('fib', { dir }), tr('Напрям'))),
      o.show !== 'meet' && toggle(tr('Ціль −0.18…−0.27'), o.goal, goal => set('fib', { goal })),
      toggle(tr('Підписи'), o.tag, tag => set('fib', { tag })),
      toggle(tr('Один колір'), o.one, one => { set('fib', { one }); color.hidden = !one; }), color,
      o.show !== 'grid' && (live = h('div.now')),
    ];
  };
  const trend = () => {
    const o = opt().trend, put = patch => set('trend', patch);
    return [
      power('TREND', tr('Трендові лінії')),
      row(tr('Лінії'), segmented([['M', tr('Місячні')], ['D', tr('Денні')], ['both', tr('Обидві')]], o.level, level => put({ level }), tr('Лінії'))),
      row(tr('Напрям'), segmented(DIRS, o.dir, dir => put({ dir }), tr('Напрям'))),
      row(tr('З кожного боку ціни'), stepper(COUNT, o.n, n => put({ n }), tr('З кожного боку ціни'))),
      toggle(tr('Минулий цикл'), o.old, old => put({ old })),
      row(tr('Історія'), stepper(BACK, o.back, back => put({ back }), tr('Історія'), m => (!m ? tr('уся') : m % 12 ? tr('{0} міс', m) : tr('{0} р', m / 12)))),
      toggle(tr('Ціна на шкалі'), o.tag, tag => put({ tag })),
      row(tr('Товщина'), segmented([1, 2, 3].map(n => [n, String(n)]), o.w, w => put({ w }), tr('Товщина'))),
      ...paint(tr('Кольори'), 'trend', [['up', tr('Ріст')], ['dn', tr('Спад')]]),
      live = h('div.now'),
    ];
  };
  /** Рядки списку: напрям, ціна, відстань і звідки взялось. */
  const now = () => {
    const r = C.autoNow(tab), o = opt().trend, price = r.price;
    if (!ind[tab] || !price) return [];
    const items = tab === 'TREND' ? (r.lines ?? []).map(l => ({ p: l.now, c: l.d > 0 ? o.up : o.dn, sign: l.d > 0 ? '↑' : '↓', text: `${day(l.src[l.a].timestamp)} → ${day(l.src[l.b].timestamp)}` }))
      : (r.zones ?? []).map(z => ({ p: z.p, c: C.MEET, sign: `×${z.n}`, text: z.tfs.map(t => `${t.label} ${[...new Set(z.of.filter(x => x.tf === t).map(x => String(x.v).replace('-', '−')))].join('/')}`).join(' · ') }));
    return items.sort((a, b) => b.p - a.p).map(x => ({ ...x, price: C.levelPrice(x.p), far: pct(x.p, price) }));
  };
  let seen = '', was = '';
  const state = () => JSON.stringify([ind.GRID, ind.TREND]);
  const refresh = () => {
    if (was !== state()) return draw(); // вимкнули чи ввімкнули в списку індикаторів
    if (!live) return;
    const items = now(), key = JSON.stringify(items);
    if (key === seen) return;
    seen = key;
    live.replaceChildren(...(items.length ? [h('h3', {}, tr('Зараз'))] : []), ...items.map(x => h('div', {}, h('i', { style: `background:${x.c}` }), h('b', {}, `${x.sign} ${x.price}`), h('span', {}, x.far), h('small', {}, x.text))));
  };
  const draw = () => {
    const y = body.parentElement?.scrollTop ?? 0;
    live = null; seen = ''; was = state();
    tabs.replaceChildren(...[['TREND', tr('Трендові')], ['GRID', tr('Автофіб')]].map(([k, name]) => h('button' + (k === tab ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(k === tab), onclick: () => show(k) }, name)));
    body.replaceChildren(...(tab === 'GRID' ? fib() : trend()).flat().filter(Boolean));
    if (body.parentElement) body.parentElement.scrollTop = y;
    refresh();
  };
  show = k => { const same = k === tab; tab = k; draw(); if (!same) body.parentElement.scrollTop = 0; };
  draw();
  const t = setInterval(refresh, 700);
  win = floating(document.querySelector('#host'), tr('Індикатори'), tabs, body, { place, onplace, onClose: () => { clearInterval(t); win = null; } });
}
