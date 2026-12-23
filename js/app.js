// Складання застосунку: екрани, панелі, шторки.
import { load, save, dump, parse, merge, contents, profiles, addProfile, renameProfile, removeProfile, useProfile, setFullHandler } from './store.js';
import { TFS, UNITS, tfOf, allTfs, customTfs, addTf, removeTf, info, altId, EX, reviveAll, validId } from './data.js';
import { TOOLS, DASH } from './tools.js';
import { h, icon, btn, sheet, ask, toast, swipePick, segmented, toggle, choose, confirmSheet } from './ui.js';
import * as C from './chart.js';
import { MARKETS, nextOpen, offset } from './markets.js';
import * as D from './draw.js';
import * as L from './lists.js';

const $ = s => document.querySelector(s);
const view = { id: 'bf:BTCUSDT', tf: '1h', type: 'candle_solid', log: false, hl: true, ma: true, mk: true, tz: 'UTC', ...load('view', {}) };
if (!['UTC', 'local', ...MARKETS.map(m => m.id)].includes(view.tz)) view.tz = 'UTC';
if (!validId(view.id)) view.id = 'bf:BTCUSDT';
let ind = load('ind', { VOL: true, EMA: [25, 60, 120, 240] }), themeMode = load('theme', 'auto');
if (!C.THEMES[themeMode]) themeMode = 'auto';
const wide = matchMedia('(min-width: 900px)'), darkQ = matchMedia('(prefers-color-scheme: dark)');
const saveView = () => save('view', view);

// ----------------------------------------------------------------- екрани

let tab = 'chart';
function go(name) {
  tab = name;
  document.body.dataset.tab = name;
  document.querySelectorAll('nav button').forEach(b => {
    const on = b.dataset.t === name;
    b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false');
  });
  L.setLive(!document.hidden && (name === 'lists' || (wide.matches && name !== 'menu')));
}
function openSymbol(id) {
  if (!wide.matches) go('chart');
  if (id !== C.cur.id || !$('#err').hidden) C.show(id, view.tf);
}

// ------------------------------------------------------------------ графік

const ERR = {
  offline: 'Немає мережі', network: '{ex} не відповідає в цій мережі', blocked: '{ex} не працює в цьому регіоні',
  limit: '{ex} просить зачекати: забагато запитів', symbol: 'На {ex} немає свічок для {t}', http: '{ex} відповіла помилкою',
};
const hooks = {
  loading(on, id, tf) {
    $('#bar').hidden = !on;
    if (on) { $('#err').hidden = true; $('#b-sym b').textContent = info(id).ticker; $('#b-tf').textContent = tf.label; }
  },
  error(kind, id, tf) {
    const s = info(id), text = (ERR[kind] ?? ERR.http).replace('{ex}', s.exName).replace('{t}', s.ticker), alt = altId(id);
    const other = kind !== 'offline' && h('button', { type: 'button', onclick: () => C.show(alt, tf.id) }, `Відкрити на ${EX[alt.slice(0, 2)].name}`);
    $('#err').replaceChildren(h('p', {}, text), h('div', {}, h('button.main', { type: 'button', onclick: () => C.show(id, tf.id) }, 'Повторити'), other));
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

const step = (t, n) => (TOOLS[t].free ? 'Малюй пальцем по графіку' : `${TOOLS[t].n > 1 ? `Точка ${n + 1} з ${TOOLS[t].n}: в` : 'В'}еди й торкнись`);
const MAG = { off: 'Магніт вимкнено', weak: 'Магніт: слабкий', strong: 'Магніт: сильний' };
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
  change() { const c = D.can(); $('#b-undo').disabled = !c.undo; $('#b-redo').disabled = !c.redo; $('#b-draw').classList.toggle('off', c.hidden); },
  tool(t, n) {
    $('#b-draw').classList.toggle('on', !!t);
    const el = $('#hint');
    el.hidden = !t;
    if (t) el.replaceChildren(icon(t), h('span', {}, step(t, n)), magnetBtn(), btn('close', 'Скасувати', D.stop));
  },
  select(d) { selBar(d); },
  askText: v => ask('Текст', v),
};

const COLORS = ['#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63', '#ffffff', '#b2b5be', '#787b86', '#434651', '#000000', '#80cbc4'];
const sample = d => {
  const s = icon('hline');
  s.innerHTML = `<path d="M4 14h20" stroke-width="2" stroke-dasharray="${DASH[d].join(' ')}"/>`;
  return s;
};
function selBar(d) {
  const el = $('#sel');
  el.hidden = !d;
  if (!d) return;
  const T = TOOLS[d.tool], dot = h('button.ib.dot', { type: 'button', 'aria-label': 'Колір', title: 'Колір', onclick: () => styleSheet(d) }, h('i', { style: `background:${d.s.c}` }));
  const w = h('button.ib', { type: 'button', 'aria-label': 'Товщина', title: 'Товщина', onclick: () => D.restyle({ w: (d.s.w % 4) + 1 }) }, h('b', {}, `${d.s.w}px`));
  const st = h('button.ib', { type: 'button', 'aria-label': 'Вигляд лінії', title: 'Вигляд лінії', onclick: () => D.restyle({ d: (d.s.d + 1) % 3 }) }, sample(d.s.d));
  const isFib = d.tool.startsWith('fib');
  el.replaceChildren(...[
    !isFib && dot, w, d.tool !== 'text' && st, btn('gear', `${T.name}: налаштування`, () => styleSheet(d)),
    btn('copy', 'Копія', D.clone), btn(d.lock ? 'lock' : 'unlock', d.lock ? 'Відкріпити' : 'Закріпити', D.toggleLock, d.lock ? '.on' : ''), btn('trash', 'Видалити', () => D.remove()),
  ].filter(Boolean));
}

function styleSheet(d) {
  const T = TOOLS[d.tool], isFib = d.tool.startsWith('fib'), box = h('div.form');
  const swatches = h('div.sw', { role: 'group', 'aria-label': 'Колір' });
  const paintSw = () => swatches.replaceChildren(...COLORS.map(c => h('button' + (c === d.s.c ? '.on' : ''), { type: 'button', style: `--c:${c}`, 'aria-label': c, onclick: () => { D.restyle({ c }); paintSw(); } })));
  if (d.tool === 'text') {
    const t = h('input', { type: 'text', maxlength: '80', 'aria-label': 'Текст' });
    t.value = d.s.text;
    t.addEventListener('input', () => { if (t.value.trim()) D.restyle({ text: t.value }); });
    box.append(t);
  }
  if (!isFib) { paintSw(); box.append(swatches); }
  box.append(h('div.fl', {}, h('span', {}, d.tool === 'text' ? 'Розмір' : 'Товщина'), segmented([1, 2, 3, 4].map(n => [n, String(n)]), d.s.w, w => D.restyle({ w }), 'Товщина')));
  if (d.tool !== 'text') box.append(h('div.fl', {}, h('span', {}, 'Лінія'), segmented([[0, 'Суцільна'], [1, 'Штрих'], [2, 'Крапки']], d.s.d, v => D.restyle({ d: v }), 'Лінія')));
  if (T.fill) box.append(toggle('Заливка', !!d.s.fill, fill => D.restyle({ fill })));
  if (isFib) {
    box.append(
      toggle('Лінія тренду', d.s.trend !== false, trend => D.restyle({ trend })),
      toggle('Продовжити праворуч', !!d.s.right, right => D.restyle({ right })),
      toggle('Продовжити ліворуч', !!d.s.left, left => D.restyle({ left })),
      toggle('Розвернути рівні', !!d.s.rev, rev => D.restyle({ rev })),
      h('div.lv', {}, d.s.lv.map((l, i) => {
        const upd = patch => D.restyle({ lv: d.s.lv.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
        const c = h('input', { type: 'checkbox', 'aria-label': `Рівень ${l.v}` }), v = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': 'Значення рівня' });
        c.checked = l.on; v.value = l.v;
        c.addEventListener('change', () => upd({ on: c.checked }));
        v.addEventListener('change', () => { const n = parseFloat(v.value.replace(',', '.')); if (Number.isFinite(n) && Math.abs(n) < 100) upd({ v: n }); else v.value = d.s.lv[i].v; });
        return h('label', {}, c, h('i', { style: `background:${l.c}` }), v);
      })));
  }
  sheet(T.name, box);
}

function drawSheet() {
  const box = h('div'), groups = {};
  for (const [id, t] of Object.entries(TOOLS)) (groups[t.g] ??= []).push([id, t]);
  const c = D.can();
  const s = sheet('Малювання', box, { tools: magnetBtn() });
  for (const [g, ts] of Object.entries(groups)) box.append(h('h3', {}, g), h('div.tools', {}, ts.map(([id, t]) => h('button', { type: 'button', onclick: () => { s.shut(); D.start(id); } }, icon(id), h('span', {}, t.name)))));
  if (c.count) box.append(h('h3', {}, 'Усі малюнки'),
    toggle('Сховати', c.hidden, v => D.setHidden(v)),
    h('button.row.red', { type: 'button', onclick: () => { s.shut(); D.removeAll(); toast('Малюнки видалено', 'Повернути', D.undo); } }, icon('trash'), h('span', {}, `Видалити всі (${c.count})`)));
}

// ----------------------------------------------------------------- шторки

function tfSheet() {
  const groups = {};
  TFS.forEach(t => (groups[t.g] ??= []).push(t));
  const pick = t => { s.shut(); C.show(C.cur.id ?? view.id, t.id); };
  const cell = t => h('button' + (t.id === view.tf ? '.on' : ''), { type: 'button', onclick: () => pick(t) }, t.label);
  const own = h('div');
  const paint = () => {
    const ts = customTfs();
    own.replaceChildren(...(ts.length ? [h('h3', {}, 'Свої'), h('div.grid.own', {}, ts.map(t => h('div', {}, cell(t), btn('close', `Прибрати ${t.label}`, () => { removeTf(t.id); paint(); }))))] : []));
  };
  let unit = 'm';
  const n = h('input', { type: 'text', inputmode: 'numeric', maxlength: '4', enterkeyhint: 'done', 'aria-label': 'Свій інтервал', placeholder: '45' });
  const form = h('form.newtf', {}, n, segmented(Object.entries(UNITS).map(([k, u]) => [k, u.t]), unit, u => { unit = u; }, 'Одиниця'), h('button.main', { type: 'submit' }, 'Додати'));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const t = addTf(/^\d+$/.test(n.value.trim()) ? +n.value : NaN, unit);
    if (t) pick(t); else toast(`Від 1 до ${UNITS[unit].max} ${UNITS[unit].name}`);
  });
  paint();
  const s = sheet('Таймфрейм', [...Object.entries(groups).map(([g, ts]) => [h('h3', {}, g), h('div.grid', {}, ts.map(cell))]).flat(), own, h('h3', {}, 'Свій інтервал'), form]);
}

function indSheet() {
  const apply = () => { save('ind', ind); C.setIndicators(ind); };
  const box = h('div');
  for (const [id, d] of Object.entries(C.INDS)) {
    const p = d.def && h('input.par', { type: 'text', inputmode: 'text', 'aria-label': `${d.name}: параметри`, title: 'Параметри через кому' });
    if (p) {
      p.value = (Array.isArray(ind[id]) ? ind[id] : d.def).join(', ');
      p.addEventListener('change', () => {
        const v = p.value.split(/[,;\s]+/).filter(Boolean).map(Number);
        const ok = v.length && v.every(n => n > 0 && n <= 1000) && (d.max ? v.length <= d.max && v.every(Number.isInteger) : v.length === d.def.length);
        if (!ok) { p.value = (Array.isArray(ind[id]) ? ind[id] : d.def).join(', '); toast(d.max ? `До ${d.max} цілих чисел через кому` : `Потрібно чисел: ${d.def.length}`); return; }
        if (ind[id]) { ind[id] = v; apply(); }
      });
    }
    const c = h('input', { type: 'checkbox', role: 'switch', 'aria-label': d.name });
    c.checked = !!ind[id];
    c.addEventListener('change', () => { ind[id] = c.checked ? (p ? p.value.split(/[,;\s]+/).map(Number) : true) : false; apply(); });
    box.append(h('div.row.tog', {}, h('span', {}, d.name), h('span.sp'), p, c));
  }
  sheet('Індикатори', box);
}

/** Підпис поясу в кутку осей: на денних і довших свічках час завжди UTC. */
function zoneLabel() {
  const o = Math.round(offset(C.localZone(), Date.now()) / 6e4), a = Math.abs(o);
  const local = 'UTC' + (o ? (o < 0 ? '−' : '+') + Math.floor(a / 60) + (a % 60 ? ':' + String(a % 60).padStart(2, '0') : '') : '');
  $('#zone').textContent = view.tz === 'UTC' || tfOf(view.tf).ms >= 864e5 ? 'UTC' : view.tz === 'local' ? local : MARKETS.find(m => m.id === view.tz).name;
}
function timeSheet() {
  const box = h('div'), wait = ms => { const m = Math.ceil(ms / 6e4), d = Math.floor(m / 1440), g = Math.floor((m % 1440) / 60); return d ? `${d}д ${g}г` : g ? `${g}г ${m % 60}хв` : `${m}хв`; };
  const paint = () => {
    const now = Date.now(), at = tz => new Intl.DateTimeFormat('uk', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
    const line = (id, name, tz, note) => h('button.row' + (id === view.tz ? '.on' : ''), { type: 'button', 'aria-pressed': String(id === view.tz), onclick: () => { view.tz = id; saveView(); C.setZone(id); zoneLabel(); paint(); } },
      h('span', {}, name), note && h('small', {}, note), h('span.sp'), h('b', {}, at(tz)));
    box.replaceChildren(line('UTC', 'UTC', 'UTC'), line('local', 'Місцевий', C.localZone()), ...MARKETS.map(m => line(m.id, m.name, m.id, `відкриття через ${wait(nextOpen(m, now) - now)}`)),
      toggle('Відкриття ринків на графіку', view.mk, mk => { view.mk = mk; saveView(); C.setTags({ mk }); }));
  };
  paint();
  const t = setInterval(paint, 15000);
  sheet('Час', box, { onClose: () => clearInterval(t) });
}

function moreSheet() {
  const restyle = () => { saveView(); applyTheme(); };
  const s = sheet(info(C.cur.id ?? view.id).ticker, h('div', {},
    h('button.row', { type: 'button', onclick: () => { s.shut(); L.addTo(C.cur.id ?? view.id); } }, icon('plus'), h('span', {}, 'Додати у список')),
    h('div.fl', {}, h('span', {}, 'Вигляд'), segmented([['candle_solid', 'Свічки'], ['candle_up_stroke', 'Порожні'], ['ohlc', 'Бари'], ['area', 'Лінія']], view.type, t => { view.type = t; restyle(); }, 'Вигляд')),
    themeRow(() => { s.shut(); themeSheet(); }),
    toggle('Логарифмічна шкала', view.log, v => { view.log = v; saveView(); C.setLog(v); }),
    h('button.row', { type: 'button', onclick: () => { s.shut(); timeSheet(); } }, h('span', {}, 'Час і відкриття ринків'), h('span.sp'), h('b', {}, $('#zone').textContent), icon('down')),
    toggle('High і Low на шкалі', view.hl, hl => { view.hl = hl; saveView(); C.setTags({ hl }); }),
    toggle('MA на шкалі', view.ma, ma => { view.ma = ma; saveView(); C.setTags({ ma }); })));
}

// ------------------------------------------------------------------- меню

let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; menu(); });
addEventListener('appinstalled', () => { installEvt = null; menu(); });
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

async function exportData() {
  const many = profiles().length > 1;
  const what = many ? await choose('Експорт', [['one', `Профіль «${profiles().find(p => p.on).name}»`], ['all', 'Усі профілі']]) : 'one';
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
    try { got = parse(await i.files[0].text()); } catch { return toast('Це не файл trew'); }
    // типовий шлях нічого не затирає: файл стає окремим профілем
    const how = got.length > 1 ? 'new' : await choose('Імпорт', [['new', 'Додати як новий профіль'], ['merge', `Долити у «${profiles().find(p => p.on).name}»`]]);
    if (!how) return;
    if (how === 'merge') { if (merge(got[0].data)) location.reload(); return; }
    const ids = got.map(p => addProfile(p.name, p.data));
    if (ids[0]) { useProfile(ids[0]); location.reload(); }
  });
  document.body.append(i); // iOS відкриває вибір надійно лише для елемента на сторінці
  i.click();
}
function profileSheet() {
  const box = h('div'), s = sheet('Профілі', box);
  const swap = id => { useProfile(id); location.reload(); };
  const paint = () => box.replaceChildren(
    ...profiles().map((p, _, all) => h('div.row.li' + (p.on ? '.on' : ''), {},
      h('button.grow', { type: 'button', onclick: () => (p.on ? s.shut() : swap(p.id)) }, h('span', {}, p.name)),
      btn('pencil', `Перейменувати «${p.name}»`, async () => { const n = await ask('Назва профілю', p.name); if (n) { renameProfile(p.id, n); paint(); menu(); } }),
      all.length > 1 && btn('trash', `Видалити «${p.name}»`, async () => {
        if (!await confirmSheet(`Видалити «${p.name}» з усіма списками й малюнками?`, 'Видалити')) return;
        removeProfile(p.id);
        if (p.on) swap(profiles()[0].id); else { paint(); menu(); }
      }))),
    h('button.row.add', { type: 'button', onclick: async () => { const n = await ask('Новий профіль', '', 'Створити'); const id = n && addProfile(n); if (id) swap(id); } }, icon('plus'), h('span', {}, 'Створити порожній')),
    h('button.row.add', { type: 'button', onclick: async () => { const n = await ask('Копія профілю', profiles().find(p => p.on).name, 'Створити'); const id = n && addProfile(n, contents()); if (id) swap(id); } }, icon('copy'), h('span', {}, 'Копія поточного')));
  paint();
}
function howInstall() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  sheet('Встановити як додаток', h('p.how', {}, ios ? 'У Safari натисни «Поділитися», далі «На початковий екран».' : 'У меню браузера вибери «Встановити додаток» або «Додати на головний екран».'));
}
function menu() {
  $('#menu').replaceChildren(h('header.top', {}, h('b.ttl', {}, 'Меню')), h('div.scroll', {},
    h('button.row', { type: 'button', onclick: profileSheet }, h('span', {}, 'Профіль'), h('span.sp'), h('b', {}, profiles().find(p => p.on).name), icon('down')),
    themeRow(themeSheet),
    h('button.row', { type: 'button', onclick: exportData }, h('span', {}, 'Експорт налаштувань')),
    h('button.row', { type: 'button', onclick: importData }, h('span', {}, 'Імпорт налаштувань')),
    !standalone && h('button.row', { type: 'button', onclick: async () => { if (installEvt) { installEvt.prompt(); } else howInstall(); } }, h('span', {}, 'Встановити як додаток'))));
}

const themeName = m => (m === 'auto' ? (darkQ.matches ? 'dark' : 'light') : m);
const themeRow = open => h('button.row', { type: 'button', onclick: open }, h('span', {}, 'Кольори'), h('span.sp'), h('b', {}, C.THEMES[themeMode]?.name ?? 'Як у системі'), icon('down'));
function themeSheet() {
  const box = h('div');
  const paint = () => box.replaceChildren(...['auto', ...Object.keys(C.THEMES)].map(m => {
    const t = C.THEMES[themeName(m)], w = t.wick, pic = h('span.pal', { style: `background:${t.bg}` });
    pic.innerHTML = `<svg viewBox="0 0 56 36" aria-hidden="true"><g stroke-width="1.5"><path stroke="${w ?? t.dn}" d="M17 5v26"/><path stroke="${w ?? t.up}" d="M39 5v26"/></g><path fill="${t.dn}" d="M13 10h8v16h-8z"/><path fill="${t.up}" d="M35 9h8v15h-8z"/></svg>`;
    return h('button.row' + (m === themeMode ? '.on' : ''), { type: 'button', 'aria-pressed': String(m === themeMode), onclick: () => { themeMode = m; save('theme', m); applyTheme(); paint(); menu(); } }, pic, h('span', {}, C.THEMES[m]?.name ?? 'Як у системі'));
  }));
  paint();
  sheet('Кольори', box);
}
function applyTheme() {
  const name = themeName(themeMode);
  document.documentElement.dataset.theme = name;
  $('meta[name=theme-color]').content = C.THEMES[name].shell ?? C.THEMES[name].bg;
  C.setTheme(name, view.type);
}

// ------------------------------------------------------------------ старт

function boot() {
  setFullHandler(() => toast('Пам’ять браузера заповнена: останню зміну не збережено'));
  const chart = C.create($('#chart'), hooks);
  D.init(chart, $('#host'), drawHooks);
  applyTheme();
  C.setTags({ hl: view.hl, ma: view.ma, mk: view.mk });
  C.setZone(view.tz); zoneLabel(); $('#zone').addEventListener('click', timeSheet);
  if (view.log) C.setLog(true);
  C.setIndicators(ind);

  $('#tools').append(
    h('button.sym', { id: 'b-sym', type: 'button', 'aria-label': 'Символ', onclick: () => L.search('open') }, h('b', {}, info(view.id).ticker)),
    h('button.tf', { id: 'b-tf', type: 'button', 'aria-label': 'Таймфрейм', onclick: tfSheet }, tfOf(view.tf).label),
    h('span.sp'),
    btn('pencil', 'Малювання', () => (D.activeTool() ? D.stop() : drawSheet())), btn('fx', 'Індикатори', indSheet),
    btn('undo', 'Скасувати дію', D.undo), btn('redo', 'Повернути дію', D.redo), btn('dots', 'Ще', moreSheet));
  const [, , , draw, , un, re] = $('#tools').children;
  draw.id = 'b-draw'; un.id = 'b-undo'; re.id = 'b-redo';
  swipePick($('#b-sym'), () => {
    const id = C.cur.id ?? view.id, ids = L.current().items, all = ids.includes(id) ? ids : [id, ...ids];
    return { items: all.map(x => { const s = info(x); return { id: x, label: s.ticker, sub: s.exName }; }), i: all.indexOf(id) };
  }, openSymbol);
  swipePick($('#b-tf'), () => {
    const now = tfOf(view.tf), all = allTfs(), ts = all.includes(now) ? all : [...all, now].sort((a, b) => a.ms - b.ms);
    return { items: ts.map(t => ({ id: t.id, label: t.label })), i: ts.indexOf(now) };
  }, id => C.show(C.cur.id ?? view.id, id));
  $('nav').append(...[['lists', 'list', 'Списки'], ['chart', 'chart', 'Графік'], ['menu', 'menu', 'Меню']].map(([t, ic, name]) => h('button', { type: 'button', 'data-t': t, onclick: () => go(t) }, icon(ic), h('span', {}, name))));

  L.init($('#lists'), openSymbol);
  menu(); drawHooks.change();
  const home = () => go(wide.matches && tab === 'chart' ? 'lists' : tab);
  wide.addEventListener('change', home); home();
  C.show(view.id, view.tf);

  darkQ.addEventListener('change', applyTheme);
  new ResizeObserver(() => chart.resize()).observe($('#host'));
  // «А» повертає автошкалу; видно лише коли ціну зсунули руками
  $('#auto').addEventListener('click', () => { C.autoScale(); $('#auto').hidden = true; });
  for (const ev of ['pointerup', 'pointercancel', 'dblclick']) $('#host').addEventListener(ev, () => setTimeout(() => { $('#auto').hidden = C.isAuto(); }, 60));
  document.addEventListener('visibilitychange', () => {
    go(tab);
    if (!document.hidden) { reviveAll(); C.catchUp(); }
  });
  addEventListener('online', () => { reviveAll(); if (!$('#err').hidden || !C.cur.id) C.show(C.cur.id ?? view.id, view.tf); else C.catchUp(); });
  addEventListener('keydown', e => {
    if (e.target.matches('input') || document.querySelector('dialog[open]')) return;
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') { if (D.activeTool()) D.stop(); else D.select(null); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && D.selected()) { e.preventDefault(); D.remove(); }
    else if (mod && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? D.redo() : D.undo(); }
  });
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js');
}
boot();
