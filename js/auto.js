// Автофібоначчі й трендові: типи рівнів, типові налаштування і перевірка того, що лежить у сховищі.
import { tr } from './i18n.js';
import { TOOLS, useSets } from './tools.js';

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

const HEX = /^#[0-9a-f]{6}$/i;
const one = (v, all, def) => (all.includes(v) ? v : def), int = (v, lo, hi, def) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : def);
const yes = (v, def) => (typeof v === 'boolean' ? v : def), hex = (v, def) => (HEX.test(v) ? v : def), obj = v => (v && typeof v === 'object' ? v : {});
/** Налаштування зі сховища або чужого файлу: чого бракує чи що зіпсовано — типове. */
export function tuned(raw) {
  const f = obj(obj(raw).fib), t = obj(obj(raw).trend), type = one(f.type, TYPES.map(([k]) => k), 'short'), tfs = Array.isArray(f.tfs) ? MEET_TFS.filter(x => f.tfs.includes(x)) : [];
  return {
    fib: {
      n: int(f.n, 1, 9, 2), show: one(f.show, ['grid', 'meet', 'both'], 'grid'), type, lv: Array.isArray(f.lv) ? levelsOf(type).map(l => l.v).filter(v => f.lv.includes(v)) : null, dir: one(f.dir, [0, 1, -1], 0),
      goal: yes(f.goal, true), tag: yes(f.tag, true), one: yes(f.one, false), c: hex(f.c, '#2962ff'),
      tfs: tfs.length > 1 ? tfs : ['4h', '1D', '1W'], gap: one(f.gap, GAPS, 0.5), min: int(f.min, 2, 4, 2),
    },
    trend: {
      level: one(t.level, ['M', 'D', 'both'], 'M'), dir: one(t.dir, [0, 1, -1], 0), n: int(t.n, 1, 9, 3), old: yes(t.old, true), back: one(t.back, BACK, 0),
      up: hex(t.up, '#089981'), dn: hex(t.dn, '#f23645'), w: int(t.w, 1, 3, 1), tag: yes(t.tag, true),
    },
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
