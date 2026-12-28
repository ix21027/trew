// Віконце налаштувань трендових, автофібоначчі, зон корекції, хвиль, зон дисбалансу й фігур: стоїть над графіком, не закриває його, і кожна зміна видна одразу.
import { tr, locale } from './i18n.js';
import { tfOf, allTfs } from './data.js';
import { h, btn, segmented, stepper, toggle, floating, COLORS } from './ui.js';
import { tuned, turn, gridsOf, levelsOf, shownLevels, slot, repaint, hide, TYPES, GAPS, BACK, MEET_TFS, FIGURE_TFS } from './auto.js';
import { COARSE } from './tools.js';
import * as own from './chart.js';
import * as pen from './draw.js';
import { label } from './wave.js';

const DIRS = [[0, tr('Усі')], [1, tr('Ріст')], [-1, tr('Спад')]], COUNT = Array.from({ length: 9 }, (_, i) => i + 1);
const row = (name, ...ctl) => h('div.fl', {}, h('span', {}, name), ...ctl);
const pct = (p, now) => `${p >= now ? '+' : '−'}${Math.abs((p / now - 1) * 100).toFixed(1)}%`;
/** 21 Oct 26: пробіли нерозривні, тож рядок із двома датами ламається лише на стрілці. */
const day = ts => { const d = new Date(ts); return [d.getUTCDate(), new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short' }).format(ts).replace('.', '').slice(0, 4), String(d.getUTCFullYear()).slice(2)].join('\u00a0'); };
/** Те саме без року, поки він поточний. */
const since = ts => { const d = day(ts); return d.slice(-2) === day(Date.now()).slice(-2) ? d.slice(0, -3) : d; };

let win = null, show = null, again = null, grips = null, C = own, D = pen; // відкрите віконце, перемикач його вкладок, ручки його індикатора, графік, про який воно розповідає, і малювання на ньому
/** Перейшли в іншу половину екрана: списки показують її графік. */
export function follow(c, d) { D.hold(null); C = c; D = d; if (grips) D.hold(grips); again?.(); }
/** ind — стан індикаторів застосунку, apply — зберегти його й перемалювати; tab — GRID, QUART, TREND, WAVE, ZONE чи FIGURE; place, onplace — де стояло віконце. */
export function openTune(tab, { ind, apply, who = () => '', place, onplace }) {
  if (win) return show(tab);
  const body = h('div'), tabs = h('div.seg', { role: 'tablist' });
  let live = []; // списки того, що зараз на графіку: { box, get → рядки, put(box, рядки) }; null замість рядків — рахунок ще в дорозі, лишаємо старі
  const opt = () => tuned(ind.opt), set = (part, patch) => { const o = opt(); ind.opt = { ...o, [part]: { ...o[part], ...patch } }; apply(); setTimeout(refresh, 60); };
  const power = (id, name) => toggle(name, !!ind[id], on => { turn(ind, id, on); apply(); was = state(); refresh(); });
  /** Кольори: дотик по зразку відкриває палітру під рядком. keys — [ключ, назва], get(ключ) — теперішній колір, put(ключ, колір) — новий. */
  const paint = (name, keys, get, put) => {
    const pal = h('div.sw', { role: 'group', hidden: true }), dots = keys.map(([k, title]) => h('button.dot', { type: 'button', title, 'aria-label': title, onclick: () => pick(k) }, h('i')));
    let now = null;
    const fill = () => {
      dots.forEach((d, i) => { d.firstChild.style.background = get(keys[i][0]); d.setAttribute('aria-expanded', String(now === keys[i][0])); });
      pal.replaceChildren(...(now === null ? [] : COLORS.map(c => h('button' + (c === get(now) ? '.on' : ''), { type: 'button', style: `--c:${c}`, 'aria-label': c, onclick: () => { put(now, c); fill(); } }))));
    };
    const pick = k => { now = now === k ? null : k; pal.hidden = now === null; fill(); if (now !== null) pal.scrollIntoView({ block: 'nearest' }); };
    fill();
    return [row(name, h('div.dots', {}, dots)), pal];
  };
  /** Таймфрейми: «Авто» — як у графіка, інакше вибрані, хоч який відкрито. put(вибрані); останній — щойно доданий. */
  const source = (now, put) => h('div.lvs', { role: 'group', 'aria-label': tr('Таймфрейм') }, h('button', { type: 'button', 'aria-pressed': String(!now.length), onclick: () => put([]) }, tr('Авто')),
    [...new Set([...allTfs(), ...now.map(tfOf)])].sort((a, b) => a.ms - b.ms).map(t => h('button', { type: 'button', 'aria-pressed': String(now.includes(t.id)), onclick: () => put(now.includes(t.id) ? now.filter(x => x !== t.id) : [...now, t.id]) }, t.label)));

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
    // у кожної сітки свій колір: перший зразок — найновіша
    const color = h('div', { hidden: !o.one }), dots = () => {
      const { src } = opt().fib, most = gridsOf(ind.GRID), tfs = src.length ? src : [null];
      color.replaceChildren(...tfs.flatMap((id, i) => paint(id && tfs.length > 1 ? tfOf(id).label : tr('Кольори'), COUNT.slice(0, most).map(n => [slot(i, n - 1, most), tr('Сітка {0}', n)]), k => opt().fib.cs[k], (k, c) => { set('fib', { cs: repaint(opt().fib.cs, k, c) }); refresh(); })));
    };
    dots();
    if (o.show !== 'meet') live.push(rows.fib);
    return [
      power('GRID', tr('Автофібоначчі')), o.show !== 'meet' && rows.fib.box,
      row(tr('Показати'), segmented([['grid', tr('Сітки')], ['meet', tr('Збіги')], ['both', tr('Разом')]], o.show, show => again({ show }), tr('Показати'))),
      o.show !== 'meet' && [h('h3', {}, tr('Таймфрейм')), source(o.src, src => again({ src }))],
      row(tr('Тип'), type), chips,
      row(tr('Останніх сіток'), stepper(COUNT, gridsOf(ind.GRID), n => { ind.GRID = [n]; apply(); was = state(); dots(); }, tr('Останніх сіток'))),
      o.show !== 'grid' && [
        h('h3', {}, tr('Збіги таймфреймів')), tfs,
        row(tr('Щонайменше'), segmented([2, 3, 4].filter(n => n <= o.tfs.length).map(n => [n, String(n)]), o.min, min => set('fib', { min }), tr('Щонайменше'))),
        row(tr('Допуск'), stepper(GAPS, o.gap, gap => set('fib', { gap }), tr('Допуск'), g => `${g}%`)),
      ],
      row(tr('Напрям'), segmented(DIRS, o.dir, dir => set('fib', { dir }), tr('Напрям'))),
      o.show !== 'meet' && toggle(tr('Ціль −0.18…−0.27'), o.goal, goal => set('fib', { goal })),
      toggle(tr('Підписи'), o.tag, tag => set('fib', { tag })),
      toggle(tr('Один колір'), o.one, one => { set('fib', { one }); color.hidden = !one; }), color,
      o.show !== 'grid' && list(),
    ];
  };
  const echo = () => {
    const o = opt().echo, put = patch => set('echo', patch), box = h('div.now.fibs'), mine = () => { const { [C.cur.id]: x, ...rest } = opt().echo.own; return [x, rest]; };
    grips = {
      get: () => (ind.QUART ? C.fallEnds() : []),
      set(k, q) {
        const [was, rest] = mine(), x = C.fallTo(k, q.t, was);
        if (x && JSON.stringify(x) !== JSON.stringify(was)) put({ own: { ...rest, [C.cur.id]: x } });
      },
    };
    live.push({ box, get: fallNow, put: (box, items) => box.replaceChildren(...items.map(x => (x.none ? h('p', {}, x.none) : h('div', {},
      h('button', { type: 'button', onclick: seeFall }, h('i', { style: `background:${o.c}` }), h('b', {}, x.text), h('small', {}, x.note)),
      x.own && h('button.auto', { type: 'button', onclick: () => { put({ own: mine()[1] }); refresh(); } }, tr('Авто')))))) });
    return [
      power('QUART', tr('Зони корекції')), box,
      h('p.hint', {}, COARSE ? tr('Квадрати на графіку — вершина й низ падіння, їх можна перетягнути. Торкнись рядка, щоб побачити його цілим.') : tr('Квадрати на графіку — вершина й низ падіння, їх можна перетягнути. Клацни рядок, щоб побачити його цілим.')),
      list(() => { const { was } = C.autoNow('QUART'); return was && [h('h3', {}, tr('Рівні з падіння {0} року', C.yearOf(was.b.t))), h('p.hint', {}, `${C.levelPrice(was.a.v)} → ${C.levelPrice(was.b.v)} · ${span(was)}`)]; }),
      h('p.hint', {}, tr('0 — вершина, 1 — низ. На цих рівнях закінчились корекції минулого великого падіння. Виділено зону, найближчу над ціною; закрився день вище — чинна наступна.')),
      toggle(tr('Підписи'), o.tag, tag => put({ tag })),
      ...paint(tr('Кольори'), [['g', tr('Найближча зона')], ['c', tr('Решта')]], k => opt().echo[k], (k, c) => { put({ [k]: c }); refresh(); }),
      h('p.hint', {}, tr('Це карта рівнів, а не сигнал: на 60 монетах старі рівні повторювались не частіше за чужі.')),
    ];
  };
  const span = ({ a, b }) => `${day(a.t)} → ${day(b.t)}`;
  /** Падіння, на яке перенесено рівні, або чому їх нема. */
  const fallNow = () => {
    if (!ind.QUART) return [];
    const { a, b, was, wait, bad, own } = C.autoNow('QUART');
    return a ? [{ text: `↓ ${C.levelPrice(a.v)} → ${C.levelPrice(b.v)}`, note: span({ a, b }), own }, ...(was ? [] : [{ none: tr('В історії цієї біржі нема ранішого великого падіння, тож порівняти нема з чим.') }])] : wait ? null : [{ none: bad ? tr('немає даних') : tr('Великого падіння зараз нема.') }];
  };
  const seeFall = async e => {
    const { a } = C.autoNow('QUART'), id = C.cur.id, tf = a && C.roomFor(a.t), edge = e.target.closest('.win')?.getBoundingClientRect().right;
    if (!a) return;
    if (C.cur.tf.id !== tf) await C.show(id, tf);
    if (C.cur.id === id && C.cur.tf.id === tf && !C.lookAt({ t: a.t }, edge)) win?.fold(); // поруч із віконцем не вмістилось — згорнуте не закриває ручок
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
      ...paint(tr('Кольори'), [['up', tr('Ріст')], ['dn', tr('Спад')]], k => opt().trend[k], (k, c) => put({ [k]: c })),
      list(),
    ];
  };
  const waves = () => {
    const o = opt().wave, put = patch => set('wave', patch);
    live.push(rows.wave);
    return [
      power('WAVE', tr('Хвилі Елліотта')), rows.wave.box,
      h('h3', {}, tr('Таймфрейм')), source(o.src ? [o.src] : [], src => { put({ src: src.at(-1) ?? '' }); draw(); }),
      toggle(tr('Лінії між хвилями'), o.line, line => put({ line })),
      toggle(tr('Ціль і злам рахунку'), o.aim, aim => put({ aim })),
      toggle(tr('Можливе продовження'), o.next, next => { put({ next }); draw(); }), ...(o.next ? [plan()] : []),
      ...paint(tr('Кольори'), [0, 1, 2].map(k => [k, tr('Ступінь {0}', k + 1)]), k => opt().wave.cs[k], (k, c) => { put({ cs: repaint(opt().wave.cs, k, c) }); refresh(); }),
    ];
  };
  const zone = () => {
    const o = opt().zone, put = patch => set('zone', patch);
    return [
      power('ZONE', tr('Зони дисбалансу')),
      h('h3', {}, tr('Таймфрейм')), source(o.src, src => { put({ src }); draw(); }),
      row(tr('З кожного боку ціни'), stepper(COUNT, o.n, n => put({ n }), tr('З кожного боку ціни'))),
      toggle(tr('Уже торкані'), o.old, old => put({ old })),
      ...paint(tr('Кольори'), [['up', tr('Покупець')], ['dn', tr('Продавець')]], k => opt().zone[k], (k, c) => put({ [k]: c })),
      list(),
    ];
  };
  const figure = () => {
    const o = opt().figure, put = patch => set('figure', patch), box = h('div.figs'), ranges = h('div.rngs');
    live.push({ box: ranges, get: rangeList, put: rangeRows }, { box, get: figureList, put: figureRows });
    return [
      power('FIGURE', tr('Технічні фігури')),
      h('h3', {}, tr('Де шукати')), h('div.lvs', { role: 'group', 'aria-label': tr('Де шукати') }, FIGURE_TFS.map(id => h('button', { type: 'button', 'aria-pressed': String(o.tfs.includes(id)), onclick: () => {
        const next = FIGURE_TFS.filter(x => (x === id) !== opt().figure.tfs.includes(x));
        if (next.length) { put({ tfs: next }); draw(); }
      } }, tfOf(id).label))),
      ranges, box,
      row(tr('На графіку водночас'), stepper(COUNT, o.n, n => put({ n }), tr('На графіку водночас'))),
      toggle(tr('Рівні на шкалі'), o.tag, tag => put({ tag })),
      toggle(tr('Діапазон Вайкофа'), o.wy, wy => put({ wy })),
      h('p.hint', {}, tr('SC або BC — кульмінація на великому обсязі, AR — відскок, ST — тихіший тест. Фаза B: ціна між межами. C: проколола край кульмінації й вернулась, а до другої межі ще не дійшла. D: закрилась за другою межею; злам тут — закриття свічки назад у діапазоні.'), ' ', tr('Це карта рівнів, а не сигнал: на денних свічках 557 монет ціна доходила до другої межі після проколу й до цілі після виходу в одному випадку з чотирьох — не частіше, ніж без діапазону.')),
      ...paint(tr('Кольори'), [['up', tr('Ріст')], ['dn', tr('Спад')], ['mid', tr('В обидва боки')]], k => opt().figure[k], (k, c) => { put({ [k]: c }); refresh(); }),
    ];
  };
  /** Усі чинні фігури символу, від найчіткішої. */
  const figureList = () => {
    if (!ind.FIGURE) return [];
    const o = opt().figure, { figs, wait } = C.figuresOn(o.tfs);
    if (wait && !figs.length) return [{ wait }];
    return [...figs.map(f => {
      const all = C.figureLevels(f), words = [...new Set(all.map(l => l[0]))];
      return { key: f.key, f: { t: f.t, tf: f.tf.id }, c: [o.dn, o.mid, o.up][(f.d ?? f.way) + 1], tf: f.tf.label, name: C.figureName(f), score: f.score, on: f.key === o.only,
        text: [f.broke ? tr('пробита {0}', since(f.broke)) : tr('складається'), ...words.map(w => `${w} ${all.filter(l => l[0] === w).map(l => C.levelPrice(l[1])).join(' / ')}`)].join(' · ') };
    }), ...(wait ? [{ wait }] : figs.length ? [] : [{ none: true }])];
  };
  /** Дотик показує саму фігуру чи діапазон на їхньому таймфреймі, ще один — знову всі. */
  const pick = async (box, x) => {
    if (!x.key.startsWith(C.cur.id + '|')) return refresh(); // символ щойно змінили, а список ще попередній
    set('figure', { only: x.on ? '' : x.key }); refresh();
    if (x.on) return;
    if (C.cur.tf.id !== x.f.tf) await C.show(C.cur.id, x.f.tf);
    if (C.cur.tf.id === x.f.tf) C.lookAt(x.f, box.closest('.win')?.getBoundingClientRect().right);
  };
  /** Діапазони Вайкофа, від старшого таймфрейму: рівні й скільки до них від ціни зараз. */
  const rangeList = () => {
    const o = opt().figure;
    if (!ind.FIGURE || !o.wy) return [];
    const { ranges, wait } = C.figuresOn(o.tfs), { price } = C.autoNow('FIGURE');
    if (!ranges.length) return wait ? [] : [{ none: true }];
    return ranges.map(f => ({ key: f.key, f: { t: f.t, tf: f.tf.id }, c: o.mid, name: `${f.tf.label} ${C.rangeName(f)}`, on: f.key === o.only, text: C.rangeLevels(f).map(([w, v]) => `${w} ${C.levelPrice(v)} ${pct(v, price)}`).join(' · ') }));
  };
  const rangeRows = (box, items) => {
    const same = JSON.stringify(items.map(x => ({ ...x, text: '' }))); // відсотки йдуть за ціною: міняємо лише їх, щоб рядок не зник під пальцем
    if (box.dataset.now === same) return box.querySelectorAll('small').forEach((e, i) => { e.textContent = items[i].text; });
    box.dataset.now = same;
    box.replaceChildren(...items.map(x => (x.key ? h('button', { type: 'button', 'aria-pressed': String(x.on), onclick: () => pick(box, x) }, h('i', { style: `background:${x.c}` }), h('b', {}, x.name), h('small', {}, x.text)) : h('p', {}, tr('Діапазону Вайкофа зараз нема')))));
  };
  const figureRows = (box, items) => {
    const all = items.filter(x => x.key);
    box.replaceChildren(...(all.length ? [h('h3', {}, all.some(x => x.on) ? COARSE ? tr('Торкнись ще раз, щоб показати всі') : tr('Клацни ще раз, щоб показати всі') : COARSE ? tr('Торкнись рядка, щоб побачити фігуру на її таймфреймі') : tr('Клацни рядок, щоб побачити фігуру на її таймфреймі'), h('span', {}, tr('Оцінка')))] : []),
      ...items.map(x => (x.key ? h('button', { type: 'button', 'aria-pressed': String(x.on), onclick: () => pick(box, x) }, h('i', { style: `background:${x.c}` }), h('b', {}, `${x.tf} ${x.name}`), h('output', {}, String(x.score)), h('small', {}, x.text)) : h('p', {}, x.wait ? tr('Шукаю…') : tr('Зараз чинних фігур нема')))),
      ...(all.length ? [h('p', {}, tr('Оцінка — чіткість форми серед таких самих фігур, від 0 до 100. Це не ймовірність.'))] : []));
  };
  const waveList = () => {
    const { ws, wait, next } = C.autoNow('WAVE'), o = opt().wave, price = p => (p > 0 ? C.levelPrice(p) : '—');
    return !ind.WAVE ? [] : !ws || wait ? null : ws.map(w => ({ key: String(w.deg), c: o.cs[w.deg], text: C.waveName(w), note: w.t ? [(next?.goals.get(w.deg) ?? w.goal) > 0 && `${tr('ціль')} ${price(next?.goals.get(w.deg) ?? w.goal)}`, `${tr('злам')} ${price(w.stop)}`].filter(Boolean).join(' · ') : tr('завершено'), off: o.off.includes(String(w.deg)) }));
  };
  const gridList = () => {
    const { grids, late } = C.autoNow('GRID'), o = opt().fib;
    return !ind.GRID ? [] : !grids || late ? null : grids.map(g => ({ key: g.key, c: o.one ? o.cs[g.slot] : g.d > 0 ? '#089981' : '#f23645', text: `${g.d > 0 ? '↑' : '↓'} ${C.levelPrice(g.from)} → ${C.levelPrice(g.to)}`, note: g.tf.label, off: o.off.includes(g.key) }));
  };
  /** Список того, що на графіку: око ховає одне, дотик по рядку лишає саме його, а ще один — повертає всі. */
  const eyes = part => (box, items) => {
    const all = items.map(x => x.key), pick = (key, only) => { set(part, { off: hide(opt()[part].off, all, key, only) }); refresh(); }, seen = items.filter(x => !x.off).length;
    box.replaceChildren(...(items.length ? [h('h3', {}, items.length < 2 ? tr('Зараз') : seen === 1 ? COARSE ? tr('Торкнись ще раз, щоб показати всі') : tr('Клацни ще раз, щоб показати всі') : COARSE ? tr('Торкнись рядка, щоб лишити саме його') : tr('Клацни рядок, щоб лишити саме його'))] : []), ...items.map(x => h('div' + (x.off ? '.off' : ''), {},
      h('button', { type: 'button', 'aria-pressed': String(!x.off), onclick: () => pick(x.key, true) }, h('i', { style: `background:${x.c}` }), h('b', {}, x.text), h('small', {}, x.note)),
      btn(x.off ? 'eyeoff' : 'eye', x.off ? tr('Показати') : tr('Сховати'), () => pick(x.key)))));
  };
  const rows = { fib: { box: h('div.now.fibs'), get: gridList, put: eyes('fib'), above: true }, wave: { box: h('div.now.fibs'), get: waveList, put: eyes('wave'), above: true } };
  /** Рядки списку: напрям, ціна, відстань і звідки взялось. */
  const now = () => {
    const r = C.autoNow(tab), o = opt()[{ ZONE: 'zone', QUART: 'echo' }[tab] ?? 'trend'], price = r.price;
    if (!ind[tab] || !price) return [];
    const items = tab === 'TREND' ? (r.lines ?? []).map(l => ({ p: l.now, c: l.d > 0 ? o.up : o.dn, sign: l.d > 0 ? '↑' : '↓', text: `${day(l.src[l.a].timestamp)} → ${day(l.src[l.b].timestamp)}` }))
      : tab === 'QUART' ? (r.zones ?? []).flatMap((z, n) => z.of.map(x => ({ p: x.p, c: n === r.next ? o.g : o.c, sign: x.r.toFixed(3), text: [day(x.t), z.over ? tr('пройдено') : n === r.next && tr('найближча')].filter(Boolean).join(' · ') })))
      : tab === 'ZONE' ? (r.zones ?? []).map(z => ({ p: z.near, c: z.s > 0 ? o.up : o.dn, sign: z.tf.label, text: z.used ? tr('торкана') : z.hit ? tr('перший дотик') : tr('не торкана') }))
      : (r.zones ?? []).map(z => ({ p: z.p, c: C.MEET, sign: `×${z.n}`, text: z.tfs.map(t => `${t.label} ${[...new Set(z.of.filter(x => x.tf === t).map(x => String(x.v).replace('-', '−')))].join('/')}`).join(' · ') }));
    return items.sort((a, b) => b.p - a.p).map(x => ({ ...x, price: C.levelPrice(x.p), far: pct(x.p, price) }));
  };
  /** head — що стоїть над рядками. */
  const list = (head = () => [h('h3', {}, tr('Зараз'))]) => {
    const box = h('div.now');
    live.push({ box, get: now, put: (box, items) => box.replaceChildren(...(items.length ? head() ?? [] : []), ...items.map(x => h('div', {}, h('i', { style: `background:${x.c}` }), h('b', {}, `${x.sign} ${x.price}`), h('span', {}, x.far), h('small', {}, x.text)))) });
    return box;
  };
  /** Повороти можливого продовження: хвиля, найближча звична ціль, відстань до неї і наступна ціль. */
  const plan = () => {
    const box = h('div.now');
    live.push({ box, get: () => {
      const { next, price } = C.autoNow('WAVE');
      return !next ? [] : next.path.map(z => ({ c: opt().wave.cs[next.deg], name: label(z.t, next.deg), price: C.levelPrice(z.p), far: pct(z.p, price), to: z.to ? tr('до {0}', C.levelPrice(z.to)) : '' }));
    }, put: (box, items) => box.replaceChildren(...(items.length ? items.map(x => h('div', {}, h('i', { style: `background:${x.c}` }), h('b', {}, `${x.name} ${x.price}`), h('span', {}, x.far), h('small', {}, x.to))) : [h('small', {}, tr('поки нічим міряти наступні хвилі'))])) });
    return box;
  };
  let was = '';
  const state = () => JSON.stringify([ind.GRID, ind.QUART, ind.TREND, ind.WAVE, ind.ZONE, ind.FIGURE]);
  const refresh = () => {
    if (was !== state()) return draw(); // вимкнули чи ввімкнули в списку індикаторів
    for (const l of live) {
      const items = l.get(), key = JSON.stringify(items);
      if (!items || key === l.seen) continue;
      const was = l.box.offsetHeight;
      l.seen = key; l.put(l.box, items);
      if (was && l.above) body.parentElement.scrollTop += l.box.offsetHeight - was; // список над кнопками виріс чи скоротився, а кнопка лишається під пальцем
    }
  };
  const draw = () => {
    const y = body.parentElement?.scrollTop ?? 0;
    live = []; was = state(); grips = null;
    tabs.replaceChildren(...[['TREND', tr('Лінії')], ['GRID', tr('Фіб')], ['QUART', '%', tr('Зони корекції')], ['WAVE', tr('Хвилі')], ['ZONE', tr('Зони')], ['FIGURE', tr('Фігури|вкладка')]].map(([k, name, title = null]) => h('button' + (k === tab ? '.on' : ''), { type: 'button', role: 'tab', title, 'aria-label': title, 'aria-selected': String(k === tab), onclick: () => show(k) }, name)));
    const name = h('div.who'); live.push({ box: name, get: () => [who()], put: (box, [t]) => { box.textContent = t; box.hidden = !t; } }); // два графіки поруч: чиї це числа
    body.replaceChildren(name, ...({ GRID: fib, QUART: echo, WAVE: waves, ZONE: zone, FIGURE: figure }[tab] ?? trend)().flat().filter(Boolean));
    if (body.parentElement) body.parentElement.scrollTop = y;
    D.hold(grips); refresh();
  };
  /** У вузькій половині екрана вкладки не вміщаються: вибрану видно завжди. */
  const reveal = () => { const b = tabs.querySelector('.on'), x = b.offsetLeft - tabs.offsetLeft; tabs.scrollLeft = Math.min(x, Math.max(tabs.scrollLeft, x + b.offsetWidth - tabs.clientWidth)); };
  show = k => { const same = k === tab; tab = k; draw(); reveal(); if (!same) body.parentElement.scrollTop = 0; };
  draw(); again = refresh;
  const t = setInterval(refresh, 700);
  win = floating(document.querySelector('#host'), tr('Індикатори'), tabs, body, { place, onplace, onClose: () => { clearInterval(t); D.hold(null); win = again = grips = null; } });
  reveal();
}
