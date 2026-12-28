// Автофібоначчі, зони корекції, трендові, хвилі, зони дисбалансу й фігури: типи рівнів, типові налаштування і перевірка того, що лежить у сховищі.
import { tr } from './i18n.js';
import { TOOLS, useSets } from './tools.js';
import { tfOf } from './data.js';

/** Рівні повного типу; останнє число — чи є рівень і в скороченому: там лише розширення та 0.618. */
const FULL = [
  [-0.618, '#2962ff', 1], [-0.27, '#ab47bc', 1], [-0.18, '#26a69a', 1], [0, '#787b86', 0], [0.236, '#f23645', 0], [0.382, '#ff9800', 0],
  [0.5, '#4caf50', 0], [0.618, '#089981', 1], [0.786, '#00bcd4', 0], [0.86, '#5c6bc0', 0], [1, '#787b86', 0],
];
export const END = -0.618; // дійшовши сюди, сітка відпрацювала, хоч які рівні показано
export const GOAL = [-0.18, -0.27]; // між ними — ціль руху
const SETS = TOOLS.fib2.sets;
/** Крім двох своїх типів — ті самі набори, що у фіби −1…1. */
export const TYPES = [['short', tr('Скорочений')], ['full', tr('Повний')], ...Object.entries(SETS).map(([k, [name]]) => [k, name])];
const made = {};
/** Усі рівні типу: { v, c, on }; on — чи показано його, доки людина нічого не міняла. */
export const levelsOf = type => (made[type] ??= SETS[type] ? useSets({ sets: [], neg: true, lv: [] }, { sets: [type] }).lv : FULL.map(([v, c, on]) => ({ v, c, on: type === 'full' || !!on })));
export const shownLevels = o => levelsOf(o.type).filter(l => (o.lv ? o.lv.includes(l.v) : l.on));

export const GAPS = [0.1, 0.2, 0.3, 0.5, 0.75, 1, 1.5, 2]; // допуск збігу, %
export const BACK = [0, 36, 24, 18, 12, 10, 8, 6, 4]; // з якого часу шукати відрізки, місяців тому; 0 — уся історія
export const MEET_TFS = ['15m', '1h', '4h', '1D', '1W', '1M'];
/** З «Одним кольором» у кожної сітки свій: перший — у найновішої. */
const PAINTS = ['#2962ff', '#ff9800', '#4caf50', '#e91e63', '#00bcd4', '#9c27b0', '#f23645', '#ffeb3b', '#089981', '#673ab7', '#80cbc4', '#787b86'];

const WAVES = ['#2962ff', '#ff9800', '#9c27b0']; // кольори ступенів, від старшого
const PLACED = 60; // на скількох символах пам’ятаємо кінці падіння, поставлені рукою
/** Кінці падіння на символах: { a, b?, fix? }, точка — { t, v }. Найдавніші — перші. */
function ends(raw) {
  const point = p => (Number.isFinite(p?.t) && p.v > 0 && Number.isFinite(p.v) ? { t: p.t, v: p.v } : null);
  return Object.fromEntries(Object.entries(obj(raw)).map(([id, x]) => [id, point(x?.a), point(x?.b), x?.fix === true]).filter(([, a]) => a).slice(-PLACED).map(([id, a, b, fix]) => [id, { a, ...(b && { b }), ...(fix && { fix }) }]));
}
const ZONES = ['4h', '1D']; // старші зони, від яких ставлять ордер
export const FIGURE_TFS = ['5m', '15m', '30m', '1h', '4h', '12h', '1D', '1W']; // де шукаємо фігури для списку
export const FIGURES = {
  ascend: tr('Висхідний трикутник'), descend: tr('Низхідний трикутник'), symmetric: tr('Симетричний трикутник'), rising: tr('Висхідний клин'), falling: tr('Низхідний клин'),
  rectangle: tr('Прямокутник'), channelUp: tr('Висхідний канал'), channelDown: tr('Низхідний канал'), flagUp: tr('Бичачий прапор'), flagDown: tr('Ведмежий прапор'), pennantUp: tr('Бичачий вимпел'), pennantDown: tr('Ведмежий вимпел'),
  doubleTop: tr('Подвійна вершина'), doubleLow: tr('Подвійне дно'), tripleTop: tr('Потрійна вершина'), tripleLow: tr('Потрійне дно'), headTop: tr('Голова й плечі'), headLow: tr('Перевернуті голова й плечі'), cup: tr('Чашка з ручкою'), cupLow: tr('Перевернута чашка'),
};
const HEX = /^#[0-9a-f]{6}$/i;
const one = (v, all, def) => (all.includes(v) ? v : def), int = (v, lo, hi, def) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : def);
const yes = (v, def) => (typeof v === 'boolean' ? v : def), hex = (v, def) => (HEX.test(v) ? v : def), obj = v => (v && typeof v === 'object' ? v : {});
/** Кольори сіток: свої, а де їх нема — типові, яких ще ніхто не має. c — єдиний колір із попередньої версії. */
function paints({ cs, c }, all) {
  const own = (Array.isArray(cs) ? cs : [c]).slice(0, all.length).map(x => hex(x, null)?.toLowerCase()).map((x, i, l) => (l.indexOf(x) === i ? x : null)), free = all.filter(x => !own.includes(x));
  return all.map((_, i) => own[i] ?? free.shift());
}
const HIDDEN = 60; // скільки прихованих сіток пам’ятаємо: давні вже відпрацювали
/** Що приховано після дотику. all — ключі всіх, що є зараз, off — уже приховані; only — лишити саму key, а коли вона й так сама — показати всі. */
export function hide(off, all, key, only) {
  const rest = off.filter(x => !all.includes(x)), now = all.filter(x => off.includes(x));
  const alone = all.length - now.length === 1 && !now.includes(key);
  return [...rest, ...(only ? (alone ? [] : all.filter(x => x !== key)) : now.includes(key) ? now.filter(x => x !== key) : [...now, key])].slice(-HIDDEN);
}
/** Який колір у сітки номер n таймфрейму номер i, коли в кожного до most сіток. */
export const slot = (i, n, most) => (i * most + n) % PAINTS.length;
/** Сітці k — колір c. Якщо він уже в іншої, вони міняються. */
export const repaint = (cs, k, c) => cs.map((x, i) => (i === k ? c : x === c ? cs[k] : x));

/** Налаштування зі сховища або чужого файлу: чого бракує чи що зіпсовано — типове. */
export function tuned(raw) {
  const f = obj(obj(raw).fib), t = obj(obj(raw).trend), w = obj(obj(raw).wave), z = obj(obj(raw).zone), p = obj(obj(raw).figure), q = obj(obj(raw).echo), type = one(f.type, TYPES.map(([k]) => k), 'short'), tfs = Array.isArray(f.tfs) ? MEET_TFS.filter(x => f.tfs.includes(x)) : [], at = Array.isArray(p.tfs) ? FIGURE_TFS.filter(x => p.tfs.includes(x)) : [];
  const known = x => typeof x === 'string' && tfOf(x).id === x, from = (v, def) => (Array.isArray(v) ? [...new Set(v)].filter(known).sort((a, b) => tfOf(a).ms - tfOf(b).ms) : def);
  return {
    fib: {
      n: int(f.n, 1, 9, 2), src: from(f.src, []), show: one(f.show, ['grid', 'meet', 'both'], 'grid'), type, lv: Array.isArray(f.lv) ? levelsOf(type).map(l => l.v).filter(v => f.lv.includes(v)) : null, dir: one(f.dir, [0, 1, -1], 0),
      goal: yes(f.goal, true), tag: yes(f.tag, true), one: yes(f.one, false), cs: paints(f, PAINTS), off: Array.isArray(f.off) ? f.off.filter(x => typeof x === 'string').slice(-HIDDEN) : [],
      tfs: tfs.length > 1 ? tfs : ['4h', '1D', '1W'], gap: one(f.gap, GAPS, 0.5), min: int(f.min, 2, 4, 2),
    },
    trend: {
      level: one(t.level, ['M', 'D', 'both'], 'M'), dir: one(t.dir, [0, 1, -1], 0), n: int(t.n, 1, 9, 3), old: yes(t.old, true), back: one(t.back, BACK, 0),
      up: hex(t.up, '#089981'), dn: hex(t.dn, '#f23645'), w: int(t.w, 1, 3, 1), tag: yes(t.tag, true),
    },
    echo: { tag: yes(q.tag, true), c: hex(q.c, '#5c6bc0'), g: hex(q.g, '#ab47bc'), own: ends(q.own) },
    wave: { src: known(w.src) ? w.src : '', off: Array.isArray(w.off) ? ['0', '1', '2'].filter(x => w.off.includes(x)) : [], line: yes(w.line, true), aim: yes(w.aim, true), next: yes(w.next, false), cs: paints(w, WAVES) },
    zone: { src: from(z.src, ZONES), n: int(z.n, 1, 9, 2), old: yes(z.old, false), up: hex(z.up, '#089981'), dn: hex(z.dn, '#f23645') },
    figure: { tfs: at.length ? at : ['15m', '1h', '4h', '1D', '1W'], n: int(p.n, 1, 9, 3), only: typeof p.only === 'string' ? p.only.slice(0, 80) : '', tag: yes(p.tag, true), wy: yes(p.wy, true), up: hex(p.up, '#089981'), dn: hex(p.dn, '#f23645'), mid: hex(p.mid, '#2962ff') },
  };
}
/** Скільки останніх сіток показати. */
export const gridsOf = v => int(Array.isArray(v) ? v[0] : NaN, 1, 9, 2);
/** Увімкнути чи вимкнути індикатор із віконцем. Скільки сіток було, лежить поряд у налаштуваннях: вимкнений їх не пам’ятає. */
export function turn(ind, id, on) {
  const o = tuned(ind.opt);
  if (id === 'GRID' && ind.GRID) ind.opt = { ...o, fib: { ...o.fib, n: gridsOf(ind.GRID) } };
  ind[id] = on && (id === 'GRID' ? [tuned(ind.opt).fib.n] : true);
}
