// Складання застосунку: екрани, панелі, шторки.
import { load, save, dump, parse, merge, contents, profiles, addProfile, renameProfile, removeProfile, useProfile, setFullHandler } from './store.js';
import { tr, lang, locale } from './i18n.js';
import { TFS, UNITS, tfOf, allTfs, customTfs, addTf, removeTf, info, altId, EX, reviveAll, validId } from './data.js';
import { TOOLS, DASH, COARSE, rgba, useSets, setsOf } from './tools.js';
import { h, icon, btn, sheet, ask, toast, swipePick, segmented, toggle, choose, confirmSheet, labels, desk, COLORS } from './ui.js';
import * as C from './chart.js';
import { MARKETS, nextOpen, offset } from './markets.js';
import * as D from './draw.js';
import * as L from './lists.js';
import { openTune } from './tune.js';
import { turn } from './auto.js';

const $ = s => document.querySelector(s);
const view = { id: 'bf:BTCUSDT', tf: '1h', type: 'candle_solid', log: false, inv: false, hl: true, ma: true, mk: true, tz: 'UTC', side: 'right', beside: 'sym', favTf: ['15m', '1h', '4h', '1D'], quick: 'fib', favs: ['fib'], accent: '', panel: true, ...load('view', {}) };
if (!['UTC', 'local', ...MARKETS.map(m => m.id)].includes(view.tz)) view.tz = 'UTC';
if (!validId(view.id)) view.id = 'bf:BTCUSDT';
view.favs = (Array.isArray(view.favs) ? view.favs : []).filter(t => Object.hasOwn(TOOLS, t));
if (!Object.hasOwn(TOOLS, view.quick)) view.quick = 'fib';
if (!Array.isArray(view.favTf)) view.favTf = [];
if (!/^#[0-9a-f]{6}$/i.test(view.accent)) view.accent = '';
let ind = load('ind', { VOL: true, EMA: [25, 60, 120, 240] }), themeMode = load('theme', 'auto');
if (!C.THEMES[themeMode]) themeMode = 'auto';
view.favInd = Array.isArray(view.favInd) ? view.favInd.filter(id => Object.hasOwn(C.INDS, id)) : null; // улюблені індикатори стоять на смузі десктопа; null — ще не обирали
const wide = matchMedia('(min-width: 900px)'), darkQ = matchMedia('(prefers-color-scheme: dark)');
const saveView = () => save('view', view);

// ----------------------------------------------------------------- списки

let listBox = null;
const live = () => L.setLive(!document.hidden && (wide.matches && !$('#lists').hidden || !!listBox));
/** На телефоні список — шторка над графіком, на широкому екрані він стоїть поруч завжди. */
function listSheet(at) {
  listBox = sheet(L.ttl, L.body, { tools: L.acts, at, onClose: () => { listBox = null; L.finish(); live(); } });
  L.reveal(); live();
}
function placeList() {
  if (wide.matches) { listBox?.shut(); $('#lists').replaceChildren(h('header.top', {}, L.ttl, h('span.sp'), L.acts), h('div.scroll', {}, L.body)); }
  live();
}
/** На десктопі список можна сховати: графік займає і його місце. */
function showList(on) {
  view.panel = on; saveView();
  frame(); live();
}
let asked = null; // що просили останнім: воно може ще вантажитись, і тоді повернутись до відкритого — це теж перехід
function openSymbol(id) {
  listBox?.shut();
  if (id !== asked || !$('#err').hidden) C.show(id, view.tf);
}

// ------------------------------------------------------------------ графік

const ERR = {
  offline: tr('Немає мережі'), network: tr('{ex} не відповідає в цій мережі'), blocked: tr('{ex} не працює в цьому регіоні'),
  limit: tr('{ex} просить зачекати: забагато запитів'), symbol: tr('На {ex} немає свічок для {t}'), http: tr('{ex} відповіла помилкою'),
};
const hooks = {
  loading(on, id, tf) {
    $('#bar').hidden = !on;
    if (on) { asked = id; $('#err').hidden = true; bar.name.textContent = info(id).ticker; layTfs(tf.id); }
  },
  error(kind, id, tf) {
    const s = info(id), text = (ERR[kind] ?? ERR.http).replace('{ex}', s.exName).replace('{t}', s.ticker), alt = altId(id);
    const other = kind !== 'offline' && h('button', { type: 'button', onclick: () => C.show(alt, tf.id) }, tr('Відкрити на {0}', EX[alt.slice(0, 2)].name));
    $('#err').replaceChildren(h('p', {}, text), h('div', {}, h('button.main', { type: 'button', onclick: () => C.show(id, tf.id) }, tr('Повторити')), other));
    $('#err').hidden = false;
  },
  leave() { D.stop(); D.select(null); },
  shown(id, tf, same) {
    view.id = id; view.tf = tf.id; saveView();
    if (!same) D.open(id);
    L.mark(id); zoneLabel();
    $('#auto').hidden = C.isAuto();
    document.title = `${info(id).ticker} · trew`;
  },
};

// ---------------------------------------------------------------- малювання

const step = (t, n) => {
  const { free, n: all } = TOOLS[t];
  if (COARSE) return free ? tr('Малюй пальцем по графіку') : all > 1 ? tr('Точка {0} з {1}: веди й торкнись', n + 1, all) : tr('Веди й торкнись');
  return free ? tr('Малюй, тримаючи кнопку миші') : all > 1 ? tr('Точка {0} з {1}: клацни на графіку', n + 1, all) : tr('Клацни на графіку');
};
const MAG = { off: tr('Магніт вимкнено'), weak: tr('Магніт: слабкий'), strong: tr('Магніт: сильний') };
function magnetBtn() {
  const b = btn('magnet', MAG[D.getMagnet()], () => {
    const next = { off: 'weak', weak: 'strong', strong: 'off' }[D.getMagnet()];
    D.setMagnet(next); paint(); toast(MAG[next]);
  });
  const paint = () => { b.dataset.m = D.getMagnet(); b.title = MAG[D.getMagnet()]; b.setAttribute('aria-label', b.title); };
  paint();
  return b;
}
const drawHooks = {
  change() { const c = D.can(); bar.undo.disabled = !c.undo; bar.redo.disabled = !c.redo; bar.draw.classList.toggle('off', c.hidden); },
  tool(t, n) {
    paintTool();
    const el = $('#hint');
    el.hidden = !t;
    if (t) el.replaceChildren(icon(t), h('span', {}, step(t, n)), magnetBtn(), btn('close', tr('Скасувати'), D.stop));
  },
  select(d) { selBar(d); },
  askText: v => ask(tr('Текст'), v),
};

const sample = d => {
  const s = icon('hline');
  s.innerHTML = `<path d="M4 14h20" stroke-width="2" stroke-dasharray="${DASH[d].join(' ')}"/>`;
  return s;
};
function selBar(d) {
  const el = $('#sel');
  el.hidden = !d;
  if (!d) return;
  const T = TOOLS[d.tool], dot = h('button.ib.dot', { type: 'button', 'aria-label': tr('Колір'), title: tr('Колір'), onclick: () => styleSheet(d) }, h('i', { style: `background:${d.s.c}` }));
  const w = h('button.ib', { type: 'button', 'aria-label': tr('Товщина'), title: tr('Товщина'), onclick: () => D.restyle({ w: (d.s.w % 4) + 1 }) }, h('b', {}, `${d.s.w}px`));
  const st = h('button.ib', { type: 'button', 'aria-label': tr('Вигляд лінії'), title: tr('Вигляд лінії'), onclick: () => D.restyle({ d: (d.s.d + 1) % 3 }) }, sample(d.s.d));
  el.replaceChildren(...[
    (T.lv ? d.s.one : !T.fixed) && dot, !T.plain && w, d.tool !== 'text' && !T.plain && st, !T.plain && btn('gear', tr('{0}: налаштування', T.name), () => styleSheet(d)),
    btn('copy', tr('Копія'), D.clone), btn(d.lock ? 'lock' : 'unlock', d.lock ? tr('Відкріпити') : tr('Закріпити'), D.toggleLock, d.lock ? '.on' : ''), btn('trash', tr('Видалити'), () => D.remove()),
  ].filter(Boolean));
}

/** Редактор рівнів: галочка, значення, знак. */
const levels = (d, key) => h('div.lv', {}, d.s[key].map((l, i) => {
  const now = () => d.s[key][i], upd = patch => D.restyle({ [key]: d.s[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const c = h('input', { type: 'checkbox', 'aria-label': tr('Рівень {0}', l.v) }), v = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': tr('Значення рівня') });
  const MINUS = /^\s*[-−–—]\s*/;
  // порожнє чи недописане число не чіпаємо: його ще набирають
  const commit = () => { const t = v.value.replace(',', '.').replace(MINUS, '-'), n = parseFloat(t); if (/\d/.test(t) && Number.isFinite(n) && Math.abs(n) < 100 && n !== now().v) upd({ v: n || 0 }); };
  c.checked = l.on; v.value = l.v;
  c.addEventListener('change', () => upd({ on: c.checked }));
  for (const ev of ['change', 'blur']) v.addEventListener(ev, () => { commit(); v.value = now().v; });
  // на цифровій клавіатурі айфона мінуса немає: кнопка ставить або прибирає його просто в полі, навіть порожньому
  const sign = h('button', { type: 'button', 'aria-label': tr('Змінити знак'), title: tr('Змінити знак'), onclick: () => {
    v.value = MINUS.test(v.value) ? v.value.replace(MINUS, '') : '-' + v.value.trim();
    commit();
    if (!/\d/.test(v.value)) v.focus();
  } }, '±');
  sign.addEventListener('mousedown', e => e.preventDefault()); // поле лишається у фокусі, клавіатура не стрибає
  return h('div', {}, h('label', {}, c, h('i', { style: `background:${d.s.one ? d.s.c : l.c}` })), v, sign);
}));

const PLACE = {
  lx: [tr('Підпис'), [['left', tr('Ліворуч')], ['center', tr('По центру')], ['right', tr('Праворуч')]]],
  ly: [tr('Щодо лінії'), [['top', tr('Над')], ['mid', tr('На лінії')], ['bot', tr('Під')]]],
};
const PLACE_V = { // напис на вертикалі йде знизу вгору
  lx: [PLACE.lx[0], [['left', tr('Унизу')], ['center', tr('Посередині')], ['right', tr('Угорі')]]],
  ly: [PLACE.ly[0], [['top', tr('Ліворуч')], ['mid', tr('На лінії')], ['bot', tr('Праворуч')]]],
};

/** Набори рівнів: дотик лишає один набір, з «Кілька наборів разом» — додає чи прибирає; останній увімкнений не гасне. after — перемалювати редактор рівнів. */
function setPick(d, after) {
  const box = h('div.grid.own.sets', { role: 'group', 'aria-label': tr('Набори рівнів') });
  let many = setsOf(d.s).length > 1;
  const use = patch => {
    document.activeElement?.blur(); // недописане значення рівня спершу зберігається на своєму місці
    D.restyle(useSets(d.s, patch)); paint(); after();
  };
  const paint = () => box.replaceChildren(...Object.entries(TOOLS[d.tool].sets).map(([k, [name]]) => {
    const all = setsOf(d.s), on = all.includes(k), rest = all.filter(x => x !== k);
    return h('button' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(on), onclick: () => use({ sets: !many ? [k] : !on ? [...rest, k] : rest.length ? rest : all }) }, name);
  }));
  paint();
  return [h('h3', {}, tr('Набори рівнів')), box, toggle(tr('Кілька наборів разом'), many, v => { many = v; }), toggle(tr('Розширення до −1'), d.s.neg, neg => use({ neg }))];
}

function styleSheet(d) {
  const T = TOOLS[d.tool], box = h('div.form'), edit = h('div');
  if (T.sets) box.append(...setPick(d, () => paintLv()));
  const swatches = h('div.sw', { role: 'group', 'aria-label': tr('Колір') });
  const paintSw = () => swatches.replaceChildren(...COLORS.map(c => h('button' + (c === d.s.c ? '.on' : ''), { type: 'button', style: `--c:${c}`, 'aria-label': c, onclick: () => { D.restyle({ c }); paintSw(); if (T.one) paintLv(); } })));
  if (d.tool === 'text') {
    const t = h('input', { type: 'text', maxlength: '80', 'aria-label': tr('Текст') });
    t.value = d.s.text;
    t.addEventListener('input', () => { if (t.value.trim()) D.restyle({ text: t.value }); });
    box.append(t);
  }
  if (T.cap) {
    const t = h('input', { type: 'text', maxlength: '80', placeholder: tr('Напис'), 'aria-label': tr('Напис'), autocomplete: 'off', enterkeyhint: 'done' });
    t.value = d.s.cap;
    t.addEventListener('input', () => D.restyle({ cap: t.value.trim() }));
    t.addEventListener('keydown', e => { if (e.key === 'Enter') t.blur(); });
    box.append(t);
  }
  if (d.s.lx) for (const [k, [name, opts]] of Object.entries(d.tool === 'vline' ? PLACE_V : PLACE)) box.append(h('div.fl', {}, h('span', {}, name), segmented(opts, d.s[k], v => D.restyle({ [k]: v }), name)));
  if (T.one) { // замість кольорів рівнів — один, його й вибирають нижче
    swatches.hidden = !d.s.one;
    box.append(toggle(tr('Один колір'), !!d.s.one, one => { D.restyle({ one }); swatches.hidden = !one; paintLv(); }));
  }
  if (T.one || !T.lv && !T.fixed) { paintSw(); box.append(swatches); }
  box.append(h('div.fl', {}, h('span', {}, d.tool === 'text' ? tr('Розмір') : tr('Товщина')), segmented([1, 2, 3, 4].map(n => [n, String(n)]), d.s.w, w => D.restyle({ w }), tr('Товщина'))));
  if (d.tool !== 'text') box.append(h('div.fl', {}, h('span', {}, tr('Лінія')), segmented([[0, tr('Суцільна')], [1, tr('Штрих')], [2, tr('Крапки')]], d.s.d, v => D.restyle({ d: v }), tr('Лінія'))));
  if (T.fill) box.append(toggle(tr('Заливка'), !!d.s.fill, fill => D.restyle({ fill })));
  if (T.rows) box.append(h('div.fl', {}, h('span', {}, tr('Рядків')), segmented(T.rows.map(n => [n, String(n)]), d.s.rows, rows => D.restyle({ rows }), tr('Рядків'))));
  for (const [k, name] of T.opts ?? []) box.append(toggle(name, !!d.s[k], v => D.restyle({ [k]: v })));
  const sets = Object.entries(T.lv ?? {});
  const paintLv = () => edit.replaceChildren(...sets.flatMap(([k, name]) => [...(sets.length > 1 ? [h('h3', {}, name)] : []), levels(d, k)]));
  paintLv(); box.append(edit);
  const r = $('#host').getBoundingClientRect(); // на десктопі меню стає з того боку, де фігури нема
  sheet(T.name, box, { at: [D.middle(d) > 0.5 ? r.left + 8 : r.right - 408, r.top + 8] });
}

/** Інструмент кнопки ліворуч від олівця: дотик малює ним, свайп по кнопці вибирає серед вибраних. */
function setQuick(t) {
  view.quick = t; saveView();
  const b = bar.quick, name = TOOLS[t].name;
  b.replaceChildren(icon(t)); b.title = name; b.setAttribute('aria-label', name);
}
/** Зірочка: list — favs (інструменти) або favInd (індикатори). */
const starBtn = (list, id, name) => {
  const b = btn('star', tr('{0}: у вибране', name), () => {
    view[list] = view[list].includes(id) ? view[list].filter(x => x !== id) : [...view[list], id];
    if (!view.favs.includes(view.quick)) setQuick(view.favs[0] ?? 'fib');
    saveView(); paint(); if (desk()) layRail();
  });
  const paint = () => { const on = view[list].includes(id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
  paint();
  return b;
};

function drawSheet() {
  const box = h('div'), groups = {};
  for (const [id, t] of Object.entries(TOOLS)) (groups[t.g] ??= []).push([id, t]);
  const c = D.can();
  const s = sheet(tr('Малювання'), box, { tools: magnetBtn(), at: bar.draw, size: 'pick' });
  for (const [g, ts] of Object.entries(groups)) box.append(h('h3', {}, g), h('div.tools', {}, ts.map(([id, t]) => h('div', {}, h('button.t', { type: 'button', onclick: () => { s.shut(); D.start(id); } }, icon(id), h('span', {}, t.name)), starBtn('favs', id, t.name)))));
  if (c.count) box.append(h('h3', {}, tr('Усі малюнки')),
    toggle(tr('Сховати'), c.hidden, v => D.setHidden(v)),
    h('button.row.red', { type: 'button', onclick: () => { s.shut(); D.removeAll(); toast(tr('Малюнки видалено'), tr('Повернути'), D.undo); } }, icon('trash'), h('span', {}, tr('Видалити всі ({0})', c.count))));
}

// ----------------------------------------------------------------- шторки

/** typed — цифра з клавіатури, з якої починають свій інтервал. */
function tfSheet(typed = '') {
  const groups = {}, all = desk(); // на десктопі зірочка стоїть у кожного таймфрейму, і режим вибору не потрібен
  TFS.forEach(t => (groups[t.g] ??= []).push(t));
  let edit = false; // зірочка в заголовку: дотик не відкриває таймфрейм, а ставить його на нижню панель
  const star = !all && view.beside === 'tfs' && btn('star', tr('Обрати для панелі'), () => { edit = !edit; paint(); });
  const fav = (t, on = !view.favTf.includes(t.id)) => { view.favTf = [...view.favTf.filter(x => x !== t.id), ...(on ? [t.id] : [])]; saveView(); layTfs(); paint(); };
  const pick = t => { s.shut(); C.show(C.cur.id ?? view.id, t.id); };
  const cell = t => {
    const on = edit ? view.favTf.includes(t.id) : t.id === view.tf;
    return h('button' + (on ? '.on' : ''), { type: 'button', ...(edit ? { 'aria-pressed': String(on) } : {}), onclick: () => (edit ? fav(t) : pick(t)) }, t.label);
  };
  const own = (t, ...more) => h('div', {}, cell(t), all && btn('star', tr('{0}: у вибране', t.label), () => fav(t), view.favTf.includes(t.id) ? '.on' : ''), ...more);
  const box = h('div');
  const paint = () => {
    const ts = customTfs();
    box.classList.toggle('stars', edit);
    if (star) { star.classList.toggle('on', edit); star.setAttribute('aria-pressed', String(edit)); }
    box.replaceChildren(...[
      edit && h('p', {}, tr('Познач таймфрейми для нижньої панелі')),
      ...Object.entries(groups).flatMap(([g, list]) => [h('h3', {}, g), h(all ? 'div.grid.own.five' : 'div.grid', {}, list.map(t => (all ? own(t) : cell(t))))]),
      ...(ts.length ? [h('h3', {}, tr('Свої')), h('div.grid.own', {}, ts.map(t => own(t, btn('close', tr('Прибрати {0}', t.label), () => { removeTf(t.id); layTfs(); paint(); }))))] : []),
    ].filter(Boolean));
  };
  let unit = 'm';
  const n = h('input', { type: 'text', inputmode: 'numeric', maxlength: '4', enterkeyhint: 'done', 'aria-label': tr('Свій інтервал'), placeholder: '45' });
  const form = h('form.newtf', {}, n, segmented(Object.entries(UNITS).map(([k, u]) => [k, u.t]), unit, u => { unit = u; }, tr('Одиниця')), h('button.main', { type: 'submit' }, tr('Додати')));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const t = addTf(/^\d+$/.test(n.value.trim()) ? +n.value : NaN, unit);
    if (t && edit) { n.value = ''; fav(t, true); } else if (t) pick(t); else toast(tr('Від 1 до {0} {1}', UNITS[unit].max, UNITS[unit].name));
  });
  paint();
  const s = sheet(tr('Таймфрейм'), [box, h('h3', {}, tr('Свій інтервал')), form], { tools: star, at: desk() ? bar.tfm : bar.tf });
  if (typed) { n.value = typed; n.focus(); }
}

const applyInd = () => { save('ind', ind); C.setIndicators(ind); paintInd(); };
const fits = (d, v) => Array.isArray(v) && v.length && v.every(n => n > 0 && n <= 1000) && (d.max ? v.length <= d.max && v.every(Number.isInteger) : v.length === d.def.length);
/** Періоди індикатора: вимкнений пам’ятає свої, а не вертається до типових. */
const params = id => [ind[id], ind.par?.[id]].find(v => fits(C.INDS[id], v)) ?? C.INDS[id].def;
function setInd(id, on) {
  const d = C.INDS[id];
  if (d.opt) turn(ind, id, on);
  else {
    if (d.def) ind.par = { ...ind.par, [id]: params(id) };
    ind[id] = on && (d.def ? params(id) : true);
  }
  applyInd();
}
/** Віконце налаштувань трендових, автофібоначчі, хвиль і зон. Відкрите зі списку — індикатор одразу на графіку. */
function tune(id) {
  if (!ind[id]) setInd(id, true);
  openTune(id, { ind, apply: applyInd, place: Array.isArray(view.win) && view.win.every(Number.isFinite) ? view.win : desk() ? [8, 1e4] : null, onplace: at => { view.win = at; saveView(); } });
}
function indSheet() {
  const box = h('div');
  for (const [id, d] of Object.entries(C.INDS)) {
    const p = !d.opt && d.def && h('input.par', { type: 'text', inputmode: 'text', 'aria-label': tr('{0}: параметри', d.name), title: tr('Параметри через кому') });
    if (p) {
      p.value = params(id).join(', ');
      p.addEventListener('change', () => {
        const v = p.value.split(/[,;\s]+/).filter(Boolean).map(Number);
        if (!fits(d, v)) { p.value = params(id).join(', '); toast(d.max ? tr('До {0} цілих чисел через кому', d.max) : tr('Потрібно чисел: {0}', d.def.length)); return; }
        ind.par = { ...ind.par, [id]: v };
        if (ind[id]) ind[id] = v;
        applyInd();
      });
    }
    const c = h('input', { type: 'checkbox', role: 'switch', 'aria-label': d.name });
    c.checked = !!ind[id];
    c.addEventListener('change', () => setInd(id, c.checked));
    box.append(h('div.row.tog', {}, desk() && starBtn('favInd', id, d.name), h('span', {}, d.name, d.note && [h('br'), h('small', {}, d.note)]), h('span.sp'), p, d.opt && btn('gear', tr('{0}: налаштування', d.name), () => { s.shut(); tune(id); }), c));
  }
  const s = sheet(tr('Індикатори'), box, { at: bar.fx, size: 'inds' });
}

/** Підпис поясу в кутку осей: на денних і довших свічках час завжди UTC. */
function zoneLabel() {
  const o = Math.round(offset(C.localZone(), Date.now()) / 6e4), a = Math.abs(o);
  const local = 'UTC' + (o ? (o < 0 ? '−' : '+') + Math.floor(a / 60) + (a % 60 ? ':' + String(a % 60).padStart(2, '0') : '') : '');
  $('#zone').textContent = view.tz === 'UTC' || tfOf(view.tf).ms >= 864e5 ? 'UTC' : view.tz === 'local' ? local : MARKETS.find(m => m.id === view.tz).name;
}
function timeSheet(at = bar.dots) {
  const box = h('div'), wait = ms => { const m = Math.ceil(ms / 6e4), d = Math.floor(m / 1440), g = Math.floor((m % 1440) / 60); return d ? tr('{0}д {1}г', d, g) : g ? tr('{0}г {1}хв', g, m % 60) : tr('{0}хв', m); };
  const paint = () => {
    const now = Date.now(), at = tz => new Intl.DateTimeFormat(locale, { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
    const line = (id, name, tz, note) => h('button.row' + (id === view.tz ? '.on' : ''), { type: 'button', 'aria-pressed': String(id === view.tz), onclick: () => { view.tz = id; saveView(); C.setZone(id); zoneLabel(); paint(); } },
      h('span', {}, name), note && h('small', {}, note), h('span.sp'), h('b', {}, at(tz)));
    box.replaceChildren(line('UTC', 'UTC', 'UTC'), line('local', tr('Місцевий'), C.localZone()), ...MARKETS.map(m => line(m.id, m.name, m.id, tr('відкриття через {0}', wait(nextOpen(m, now) - now)))),
      toggle(tr('Відкриття ринків на графіку'), view.mk, mk => { view.mk = mk; saveView(); C.setTags({ mk }); }));
  };
  paint();
  const t = setInterval(paint, 15000);
  sheet(tr('Час'), box, { onClose: () => clearInterval(t), at });
}

/** «⋯»: спершу графік, далі нижня панель і сам додаток. at — де було прокручено до перезавантаження. */
function moreSheet(at = 0) {
  const restyle = () => { saveView(); applyTheme(); }, scale = o => { Object.assign(view, o); saveView(); C.setScale(o); $('#auto').hidden = C.isAuto(); };
  const go = (name, open, now) => h('button.row', { type: 'button', onclick: () => { s.shut(); open(); } }, h('span', {}, name), now && [h('span.sp'), h('b', {}, now), icon('down')]);
  const pick = (name, opts, now, fn) => h('div.fl', {}, h('span', {}, name), segmented(opts, now, fn, name));
  const s = sheet(info(C.cur.id ?? view.id).ticker, h('div', {},
    h('button.row', { type: 'button', onclick: () => { s.shut(); L.addTo(C.cur.id ?? view.id, bar.dots); } }, icon('plus'), h('span', {}, tr('Додати у список'))),
    pick(tr('Вигляд'), [['candle_solid', tr('Свічки')], ['candle_up_stroke', tr('Порожні')], ['ohlc', tr('Бари')], ['area', tr('Лінія')]], view.type, t => { view.type = t; restyle(); }),
    go(tr('Кольори'), themeSheet, C.THEMES[themeMode]?.name ?? tr('Як у системі')),
    toggle(tr('Інвертувати графік'), view.inv, inv => scale({ inv })),
    toggle(tr('Логарифмічна шкала'), view.log, log => scale({ log })),
    go(tr('Час і відкриття ринків'), timeSheet, $('#zone').textContent),
    toggle(tr('High і Low на шкалі'), view.hl, hl => { view.hl = hl; saveView(); C.setTags({ hl }); }),
    toggle(tr('MA на шкалі'), view.ma, ma => { view.ma = ma; saveView(); C.setTags({ ma }); }),
    ...(desk() ? [] : [h('h3', {}, tr('Нижня панель')),
    pick(tr('Тикер і таймфрейм'), [['left', tr('Ліворуч')], ['right', tr('Праворуч')]], view.side, v => { view.side = v; saveView(); layBar(); }),
    pick(tr('Поруч із таймфреймом'), [['sym', tr('Тикер')], ['tfs', tr('Обрані')]], view.beside, v => {
      view.beside = v; saveView(); layBar();
      if (v === 'tfs') toast(tr('Щоб змінити набір, торкнись поточного таймфрейму, а потім зірочки'));
    })]),
    h('h3', {}, tr('Додаток')),
    desk() && go(tr('Гарячі клавіші'), keySheet),
    go(tr('Профіль'), profileSheet, profiles().find(p => p.on).name),
    pick(tr('Мова'), [['en', 'English'], ['uk', 'Українська']], lang, v => { if (v !== lang && save('lang', v)) { sessionStorage.setItem('trew:more', body.scrollTop); location.reload(); } }),
    go(tr('Експорт налаштувань'), exportData),
    go(tr('Імпорт налаштувань'), importData),
    !standalone && go(tr('Встановити як додаток'), () => (installEvt ? installEvt.prompt() : howInstall()))), { at: bar.dots });
  const body = s.querySelector('.sb');
  body.scrollTop = at;
}

let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { installEvt = null; });
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

async function exportData() {
  const many = profiles().length > 1;
  const what = many ? await choose(tr('Експорт'), [['one', tr('Профіль «{0}»', profiles().find(p => p.on).name)], ['all', tr('Усі профілі')]]) : 'one';
  if (!what) return;
  const f = new File([JSON.stringify(dump(what === 'all'))], `trew-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = h('a', { href: URL.createObjectURL(f), download: f.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function importData() {
  const i = h('input', { type: 'file', hidden: true }); // без accept: Android інакше ховає файли з месенджерів
  i.addEventListener('cancel', () => i.remove());
  i.addEventListener('change', async () => {
    i.remove();
    let got;
    try { got = parse(await i.files[0].text()); } catch { return toast(tr('Це не файл trew')); }
    // типовий шлях нічого не затирає: файл стає окремим профілем
    const how = got.length > 1 ? 'new' : await choose(tr('Імпорт'), [['new', tr('Додати як новий профіль')], ['merge', tr('Долити у «{0}»', profiles().find(p => p.on).name)]]);
    if (!how) return;
    if (how === 'merge') { if (merge(got[0].data)) location.reload(); return; }
    const ids = got.map(p => addProfile(p.name, p.data));
    if (ids[0]) { useProfile(ids[0]); location.reload(); }
  });
  document.body.append(i); // iOS відкриває вибір надійно лише для елемента на сторінці
  i.click();
}
function profileSheet() {
  const box = h('div'), s = sheet(tr('Профілі'), box, { at: bar.dots });
  const swap = id => { useProfile(id); location.reload(); };
  const paint = () => box.replaceChildren(
    ...profiles().map((p, _, all) => h('div.row.li' + (p.on ? '.on' : ''), {},
      h('button.grow', { type: 'button', onclick: () => (p.on ? s.shut() : swap(p.id)) }, h('span', {}, p.name)),
      btn('pencil', tr('Перейменувати «{0}»', p.name), async () => { const n = await ask(tr('Назва профілю'), p.name); if (n) { renameProfile(p.id, n); paint(); } }),
      all.length > 1 && btn('trash', tr('Видалити «{0}»', p.name), async () => {
        if (!await confirmSheet(tr('Видалити «{0}» з усіма списками й малюнками?', p.name), tr('Видалити'))) return;
        removeProfile(p.id);
        if (p.on) swap(profiles()[0].id); else paint();
      }))),
    h('button.row.add', { type: 'button', onclick: async () => { const n = await ask(tr('Новий профіль'), '', tr('Створити')); const id = n && addProfile(n); if (id) swap(id); } }, icon('plus'), h('span', {}, tr('Створити порожній'))),
    h('button.row.add', { type: 'button', onclick: async () => { const n = await ask(tr('Копія профілю'), profiles().find(p => p.on).name, tr('Створити')); const id = n && addProfile(n, contents()); if (id) swap(id); } }, icon('copy'), h('span', {}, tr('Копія поточного'))));
  paint();
}
function howInstall() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  sheet(tr('Встановити як додаток'), h('p.how', {}, ios ? tr('У Safari натисни «Поділитися», далі «На початковий екран».') : tr('У меню браузера вибери «Встановити додаток» або «Додати на головний екран».')));
}

const themeName = m => (m === 'auto' ? (darkQ.matches ? 'dark' : 'light') : m);
function themeSheet() {
  const box = h('div');
  const paint = () => box.replaceChildren(...['auto', ...Object.keys(C.THEMES)].map(m => {
    const t = C.THEMES[themeName(m)], w = t.wick, pic = h('span.pal', { style: `background:${t.bg}` });
    pic.innerHTML = `<svg viewBox="0 0 56 36" aria-hidden="true"><g stroke-width="1.5"><path stroke="${w ?? t.dn}" d="M17 5v26"/><path stroke="${w ?? t.up}" d="M39 5v26"/></g><path fill="${t.dn}" d="M13 10h8v16h-8z"/><path fill="${t.up}" d="M35 9h8v15h-8z"/></svg>`;
    return h('button.row' + (m === themeMode ? '.on' : ''), { type: 'button', 'aria-pressed': String(m === themeMode), onclick: () => { themeMode = m; save('theme', m); applyTheme(); paint(); } }, pic, h('span', {}, C.THEMES[m]?.name ?? tr('Як у системі')));
  }));
  paint();
  sheet(tr('Кольори'), h('div', {}, box, h('h3', {}, tr('Акцентний колір')), accentPick()), { at: bar.dots });
}
const ACCENTS = ['#2962ff', '#5c6bc0', '#673ab7', '#9c27b0', '#e91e63', '#f23645', '#ff6d00', '#ff9800', '#ffeb3b', '#8bc34a', '#4caf50', '#089981', '#00bcd4', '#80cbc4', '#ffffff'];
/** Перший — типовий: з ним діють відтінки з app.css. Останній відкриває палітру телефона. */
function accentPick() {
  const own = h('input', { type: 'color', value: view.accent || ACCENTS[0], 'aria-label': tr('Свій колір'), oninput: () => set(own.value) }), any = h('label', {}, own);
  const box = h('div.sw', { role: 'group', 'aria-label': tr('Акцентний колір') }, ACCENTS.map(c => h('button', { type: 'button', style: `--c:${c}`, 'aria-label': c, onclick: () => set(c) })), any);
  const mark = () => {
    const now = view.accent || ACCENTS[0], i = ACCENTS.indexOf(now);
    [...box.children].forEach((e, k) => { const on = k === (i < 0 ? ACCENTS.length : i); e.classList.toggle('on', on); if (e !== any) e.setAttribute('aria-pressed', String(on)); });
    any.style.setProperty('--c', i < 0 ? now : 'transparent');
    if (own.value !== now) own.value = now; // інакше повторний вибір того самого свого кольору не дав би події
  };
  const set = c => { view.accent = c === ACCENTS[0] ? '' : c; saveView(); applyAccent(); mark(); };
  mark();
  return box;
}
/** Заливка, напис на ній, той самий колір для написів на панелі й бліде тло під ними. Надто схожий на тло колір зсувається, доки його не видно. */
function applyAccent() {
  const el = document.documentElement, panel = getComputedStyle(el).getPropertyValue('--panel').trim();
  const fill = view.accent && C.visible(view.accent, panel, 1.8), text = fill && C.visible(fill, panel, 4.5);
  const v = { '--accent': fill, '--on-a': fill && C.onColor(fill), '--knob': fill && C.onColor(fill, 0.6), '--on-t': text, '--on': text && rgba(text, themeName(themeMode) === 'light' ? 0.1 : 0.16) };
  for (const k in v) el.style.setProperty(k, v[k]);
}
function applyTheme() {
  const name = themeName(themeMode);
  document.documentElement.dataset.theme = name;
  $('meta[name=theme-color]').content = C.THEMES[name].shell ?? C.THEMES[name].bg;
  applyAccent();
  C.setTheme(name, view.type);
}

// --------------------------------------------------------------- клавіші

/** Клавіші десктопа. Повертає true, якщо клавіша наша. */
function hotkey(e) {
  if (e.altKey) { if (e.shiftKey || !HOT[e.code]) return false; D.start(HOT[e.code]); return true; }
  if (/^[1-9]$/.test(e.key)) { tfSheet(e.key); return true; }
  // на українській розкладці беремо літеру з тієї самої клавіші: тикери пишуть латиницею
  const c = /^[a-z]$/i.test(e.key) ? e.key : /^\p{L}$/u.test(e.key) && /^Key[A-Z]$/.test(e.code) ? e.code[3] : '';
  if (c) { L.search('open', c); return true; }
  if (e.shiftKey || !['ArrowUp', 'ArrowDown'].includes(e.key) || e.target.closest('.win')) return false;
  const id = !e.repeat && L.near(e.key === 'ArrowUp' ? -1 : 1); // затиснута стрілка не засипає біржу запитами
  if (id) { L.mark(id); L.reveal(id); openSymbol(id); }
  return true;
}
function keySheet() {
  const mod = MAC ? '⌘' : 'Ctrl+', shift = MAC ? '⇧' : 'Shift+', row = (what, ...ks) => h('div.row.keys', {}, h('span', {}, what), h('span.sp'), ks.map(k => h('kbd', {}, k)));
  sheet(tr('Гарячі клавіші'), h('div', {},
    row(tr('Пошук символу'), 'A…Z'), row(tr('Таймфрейм'), '1…9'), row(tr('Сусідній символ списку'), '↑', '↓'),
    ...Object.entries(HOT).map(([k, t]) => row(TOOLS[t].name, ALT + k[3])),
    row(tr('Скасувати дію'), mod + 'Z'), row(tr('Повернути дію'), mod + shift + 'Z'), row(tr('Видалити фігуру'), MAC ? '⌫' : 'Delete'), row(tr('Скасувати'), 'Esc')), { at: bar.dots });
}

// ------------------------------------------------------------------ старт

let bar, barTf = view.tf;
const rail = h('div', { id: 'rail', role: 'toolbar', 'aria-orientation': 'vertical', 'aria-label': tr('Вибране') });
/** Каркас. Десктоп: панель угорі, смуга з вибраним ліворуч, список праворуч. Телефон: графік, а під ним панель. */
function frame() {
  const on = desk(), cls = document.documentElement.classList, list = on && view.panel;
  if (on) $('#host').before($('#tools'), rail); else if (cls.contains('desk')) { rail.remove(); $('#host').after($('#tools')); }
  cls.toggle('desk', on);
  $('#lists').hidden = on && !list;
  if (!bar) return;
  bar.list.title = !on ? tr('Списки') : list ? tr('Сховати список') : tr('Показати список'); bar.list.setAttribute('aria-label', bar.list.title);
}
const HOT = { KeyT: 'trend', KeyH: 'hline', KeyJ: 'hray', KeyV: 'vline', KeyF: 'fib' }, MAC = /Mac/.test(navigator.platform), ALT = MAC ? '⌥' : 'Alt+';
/** Смуга ліворуч: олівець, вибрані інструменти, улюблені індикатори і кнопка до всіх. Олівець і вона лишаються на місці, навіть коли смугу треба гортати. */
function layRail() {
  if (!view.favInd) { view.favInd = Object.keys(C.INDS).filter(id => ind[id]); saveView(); } // починаємо з тих, що вже ввімкнені
  const tools = Object.keys(TOOLS).filter(t => view.favs.includes(t)).map(t => { const b = btn(t, TOOLS[t].name, () => (D.activeTool() === t ? D.stop() : D.start(t))); b.dataset.tool = t; return b; });
  const chips = Object.keys(C.INDS).filter(id => view.favInd.includes(id)).map(id => h('button.chip', { type: 'button', 'aria-label': C.INDS[id].name, 'data-ind': id, onclick: () => setInd(id, !ind[id]) }, C.INDS[id].short ?? id));
  rail.replaceChildren(bar.draw, h('div', { role: 'group', 'aria-label': tr('Вибрані інструменти') }, tools), h('i.hr'), h('div', { role: 'group', 'aria-label': tr('Улюблені індикатори') }, chips), bar.fx);
  for (const b of rail.querySelectorAll('.ib')) b.title = ''; // назву показує підпис біля смуги
  paintTool(); paintInd();
}
labels(rail, b => {
  const { tool, ind: id } = b.dataset, key = Object.keys(HOT).find(k => HOT[k] === tool);
  return [h('span', {}, b.getAttribute('aria-label')), key && h('kbd', {}, ALT + key[3]), id && C.INDS[id].opt && btn('gear', tr('{0}: налаштування', C.INDS[id].name), () => tune(id))];
});
const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
function paintInd() { for (const b of rail.querySelectorAll('.chip')) press(b, !!ind[b.dataset.ind]); }
/** Яким інструментом зараз малюють: його кнопка, а коли своєї нема — олівець. */
function paintTool() {
  const t = D.activeTool();
  bar.quick.classList.toggle('on', t === view.quick);
  for (const b of rail.querySelectorAll('[data-tool]')) press(b, b.dataset.tool === t);
  bar.draw.classList.toggle('on', !!t && !ready(t));
}
/** Чи має інструмент свою кнопку на панелі. */
const ready = t => (desk() ? view.favs.includes(t) : t === view.quick);
/** Нижня панель: тикер з таймфреймом і «⋯» зі скасуванням стоять по різних краях, інструменти між ними. Список відкриває тикер, а без нього — окрема кнопка. */
function layBar() {
  if (desk()) return layDesk();
  const { sym, tf, tfs, sp, quick, draw, fx, undo, redo, list, dots } = bar, fav = view.beside === 'tfs';
  sym.replaceChildren(bar.name);
  for (const b of [draw, fx]) b.title = b.getAttribute('aria-label');
  const own = fav ? [tfs] : view.side === 'left' ? [sym, tf] : [tf, sym], back = fav ? [undo, redo, list] : [undo, redo];
  $('#tools').replaceChildren(...(view.side === 'left' ? [...own, sp, quick, draw, fx, ...back, dots] : [dots, ...back, sp, quick, draw, fx, ...own]));
  layTfs(); paintTool();
}
/** Верхня панель десктопа: пошук символу, обрані таймфрейми, скасування, список і «⋯». */
function layDesk() {
  const { sym, name, tfs, tfm, sp, undo, redo, list, dots } = bar;
  sym.replaceChildren(icon('search'), name);
  $('#tools').replaceChildren(sym, h('i.vr'), tfs, tfm, sp, undo, redo, h('i.vr'), list, dots);
  layTfs(); layRail();
}
/** Обрані таймфрейми замість тикера. Поточний серед них — сама кнопка таймфрейму: зі свайпом і списком від дотику. */
function layTfs(now = barTf) {
  const { tf, tfs } = bar, t0 = tfOf(barTf = now);
  tf.textContent = t0.label;
  if (!desk() && view.beside !== 'tfs') return;
  const x = tfs.scrollLeft, ts = [...new Set([...allTfs().filter(t => view.favTf.includes(t.id)), t0])].sort((a, b) => a.ms - b.ms);
  tfs.replaceChildren(...ts.map(t => (t === t0 ? tf : h('button.tf', { type: 'button', onclick: () => C.show(C.cur.id ?? view.id, t.id) }, t.label))));
  // поточний видно завжди, разом із краєм сусіднього
  tfs.scrollLeft = Math.max(Math.min(x, tf.offsetLeft - 20), tf.offsetLeft + tf.offsetWidth + 20 - tfs.clientWidth);
}

function boot() {
  document.documentElement.lang = lang;
  frame();
  for (const el of document.querySelectorAll('[aria-label]')) { el.setAttribute('aria-label', tr(el.getAttribute('aria-label'))); if (el.title) el.title = tr(el.title); }
  $('#auto').textContent = tr('А');
  setFullHandler(() => toast(tr('Пам’ять браузера заповнена: останню зміну не збережено')));
  const chart = C.create($('#chart'), hooks);
  D.init(chart, $('#host'), drawHooks);
  applyTheme();
  C.setTags({ hl: view.hl, ma: view.ma, mk: view.mk });
  C.setZone(view.tz); zoneLabel(); $('#zone').addEventListener('click', () => timeSheet($('#zone')));
  C.setScale({ log: view.log, inv: view.inv });
  C.setIndicators(ind);

  bar = {
    dots: btn('dots', tr('Ще'), () => moreSheet()), list: btn('list', tr('Списки'), () => (desk() ? showList(!view.panel) : listSheet(bar.list))), undo: btn('undo', tr('Скасувати дію'), D.undo), redo: btn('redo', tr('Повернути дію'), D.redo), sp: h('span.sp'),
    quick: btn(view.quick, '', () => (D.activeTool() === view.quick ? D.stop() : D.start(view.quick))),
    draw: btn('pencil', tr('Малювання'), () => (D.activeTool() && !ready(D.activeTool()) ? D.stop() : drawSheet())), fx: btn('fx', tr('Індикатори'), indSheet),
    tf: h('button.tf', { id: 'b-tf', type: 'button', 'aria-label': tr('Таймфрейм'), onclick: () => tfSheet() }, tfOf(view.tf).label), tfm: btn('down', tr('Усі таймфрейми'), () => tfSheet(), '.tfm'),
    tfs: h('div.tfs', { role: 'group', 'aria-label': tr('Обрані таймфрейми') }),
    sym: h('button.sym', { id: 'b-sym', type: 'button', 'aria-label': tr('Символ'), onclick: () => (wide.matches ? L.search('open') : listSheet(bar.sym)) }), name: h('b', {}, info(view.id).ticker),
  };
  for (const k of ['undo', 'redo', 'quick', 'draw', 'list']) bar[k].id = 'b-' + k;
  frame(); setQuick(view.quick); layBar();
  swipePick(bar.quick, () => {
    const all = Object.keys(TOOLS).filter(t => t === view.quick || view.favs.includes(t));
    if (all.length < 2) toast(tr('Познач інструменти зірочкою в меню малювання'));
    return { items: all.map(t => ({ id: t, label: TOOLS[t].name, icon: t })), i: all.indexOf(view.quick) };
  }, t => { D.stop(); setQuick(t); D.start(t); });
  // активи списку гортає тикер, а коли його замінили обрані таймфрейми — іконка списку
  for (const el of [bar.sym, bar.list]) swipePick(el, () => {
    const id = C.cur.id ?? view.id, ids = L.current().items, all = ids.includes(id) ? ids : [id, ...ids];
    return { items: all.map(x => { const s = info(x); return { id: x, label: s.ticker, sub: s.exName }; }), i: all.indexOf(id) };
  }, openSymbol);
  swipePick(bar.tf, () => {
    const now = tfOf(view.tf), all = allTfs(), ts = all.includes(now) ? all : [...all, now].sort((a, b) => a.ms - b.ms);
    return { items: ts.map(t => ({ id: t.id, label: t.label })), i: ts.indexOf(now) };
  }, id => C.show(C.cur.id ?? view.id, id));

  L.init(openSymbol);
  drawHooks.change();
  wide.addEventListener('change', () => { frame(); layBar(); placeList(); }); placeList();
  C.show(view.id, view.tf);

  darkQ.addEventListener('change', applyTheme);
  new ResizeObserver(() => chart.resize()).observe($('#host'));
  // «А» повертає автошкалу; видно лише коли ціну зсунули руками
  $('#auto').addEventListener('click', () => { C.autoScale(); $('#auto').hidden = true; });
  for (const ev of ['pointerup', 'pointercancel', 'dblclick']) $('#host').addEventListener(ev, () => setTimeout(() => { $('#auto').hidden = C.isAuto(); }, 60));
  // клавіатура телефона: якщо піти в інший додаток, не закривши її, сторінка лишається піднятою й після повернення
  const typing = () => !!document.activeElement?.matches('input[type=text], input[type=search]');
  // iPhone (з iOS 27.3) вкорочує сторінку й на клавіатуру чужого додатка, з якого сюди перейшли, — внизу лишалась темна смуга.
  // Тому на клавіатуру зважаємо, лише поки пишуть у нашому полі.
  const vp = $('meta[name=viewport]'), keyboard = () => {
    const c = vp.content.replace(/interactive-widget=[a-z-]+/, `interactive-widget=${typing() ? 'resizes' : 'overlays'}-content`);
    if ('standalone' in navigator && vp.content !== c) vp.content = c;
  };
  keyboard(); addEventListener('focusin', () => typing() && keyboard());
  // клавіатура лягає поверх сторінки (iPhone до iOS 27.3), і сторінку під нею можна посунути — пошук займає лише ту частину екрана, яку видно;
  // або вкорочує сторінку (новіші iPhone, Android) — тоді поле, в якому пишуть, могло лишитись за нижнім краєм меню
  const fit = e => {
    const v = visualViewport, d = $('.sheet.full'), on = v && typing() && v.scale < 1.01, y = on ? Math.max(0, v.offsetTop) : 0, over = on ? Math.max(0, document.documentElement.clientHeight - y - v.height) : 0;
    d?.style.setProperty('--kt', `${y}px`); d?.style.setProperty('--kb', `${over}px`);
    if (on && !d && e.type === 'resize' && over < 1) document.activeElement.scrollIntoView({ block: 'nearest' });
  };
  addEventListener('focusin', fit); addEventListener('focusout', e => setTimeout(fit, 0, e));
  for (const ev of ['resize', 'scroll']) visualViewport?.addEventListener(ev, fit);
  const settle = () => {
    if (typing()) return;
    const el = document.documentElement;
    if (!el.scrollTop && !scrollY && !visualViewport?.offsetTop) return;
    el.style.height = 'calc(100% + 1px)'; scrollTo(0, 1); // нульовий зсув браузер пропускає, тому рухаємо на піксель і назад
    requestAnimationFrame(() => { scrollTo(0, 0); el.style.height = ''; });
  };
  const settleSoon = () => { [0, 120, 500].forEach(ms => setTimeout(settle, ms)); setTimeout(keyboard, 500); }; // не раніше, ніж клавіатура сховається: інакше iPhone не прибере її відступ
  document.addEventListener('close', settleSoon, true); // шторку закрили, не вийшовши з поля
  addEventListener('focusout', settleSoon); addEventListener('pageshow', settleSoon);
  visualViewport?.addEventListener('resize', settleSoon);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) typing() && document.activeElement.blur(); else settleSoon();
    live();
    if (!document.hidden) { reviveAll(); C.catchUp(); }
  });
  addEventListener('online', () => { reviveAll(); if (!$('#err').hidden || !C.cur.id) C.show(C.cur.id ?? view.id, view.tf); else C.catchUp(); });
  addEventListener('keydown', e => {
    if (e.target.matches('input, select') || document.querySelector('dialog[open]')) return;
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') { if (D.activeTool()) D.stop(); else D.select(null); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && D.selected()) { e.preventDefault(); D.remove(); }
    else if (mod && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? D.redo() : D.undo(); }
    else if (!mod && desk() && hotkey(e)) e.preventDefault();
  });
  const at = sessionStorage.getItem('trew:more'); // мову змінюють у «⋯», і після перезавантаження меню відкрите на тому самому місці
  if (at !== null) { sessionStorage.removeItem('trew:more'); moreSheet(+at); }
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js');
}
boot();
