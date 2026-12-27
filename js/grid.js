// Автосітка Фібоначчі: де імпульс почався й де закінчився, вирішують закриті свічки, а не око.
const FULL = 3; // стільки свічок має повна корекція
const EASE = 3e-4, TICKS = 3.5; // відкриття, що відрізняється на таку частку, і тіла, що різняться на стільки кроків ціни, ще вважаються однаковими

/**
 * Імпульси, які вже мають повну корекцію. d: 1 — ріст, −1 — падіння; a, b — свічки, на тінях яких стоять 100 % і 0 % (from, to — їхні ціни).
 * step — крок ціни.
 */
export function legs(bars, step = 0) {
  const out = [];
  if (!bars.length) return out;
  const body = i => bars[i].close - bars[i].open;
  let d = body(0) >= 0 ? 1 : -1, pair = [0, 0], first = 0, n = 0;
  const far = i => (d > 0 ? bars[i].high : bars[i].low), base = i => (d > 0 ? bars[i].low : bars[i].high);
  const edge = i => Math.max(bars[i].open * d, bars[i].close * d);
  /** Свічка проти руху. Якщо вона відкрилась далі за першу, корекція рахується від неї. */
  const full = i => {
    if (body(i) * d >= 0) return false;
    const o = bars[first].open;
    if (!n || (bars[i].open - o) * d > EASE * Math.abs(o)) { first = i; n = 1; } else n++;
    return n === FULL;
  };
  for (let t = 1; t < bars.length; t++) {
    if (!full(t)) continue;
    const f = first;
    let l = f - 1;
    while (l >= pair[0] && body(l) * d <= 0) l--;
    if (l < pair[0]) l = f;
    // 0 % — тінь тієї з двох свічок на вершині, чиє тіло сягнуло далі, за рівних — свічки імпульсу; 100 % — найдальша ціна від початку руху.
    // На Binance свічка часто відкривається на крок далі, ніж закрилась попередня: без допуску 0 % перескакував би на сусідню.
    const b = edge(f) - edge(l) > TICKS * step ? f : l;
    let a = pair[0];
    for (let i = a; i <= b; i++) if ((base(i) - base(a)) * d < 0) a = i;
    out.push({ d, a, b, from: base(a), to: far(b) });
    pair = [l, f]; d = -d; n = 0;
    t = f; // свічки корекції вже належать новому руху — рахуємо їх ще раз
  }
  return out;
}

/** Крок ціни — найменша різниця між закриттям і наступним відкриттям серед останніх свічок. За старими його не взяти: біржа могла його змінити. */
const tick = bars => bars.slice(-50).reduce((m, b, i, a) => Math.min(m, (i && Math.abs(b.open - a[i - 1].close)) || m), Infinity);

const memo = new WeakMap();
/** Імпульси закритих свічок. Вони міняються раз на свічку, а питають про них щотику й одразу на кількох таймфреймах. */
export function closedLegs(bars, closed) {
  const { open, high, low, close } = bars[closed - 1] ?? {}, key = [closed, open, high, low, close].join(), got = memo.get(bars);
  if (got?.key === key) return got.all;
  const shut = bars.slice(0, closed), all = legs(shut, tick(shut));
  memo.set(bars, { key, all });
  return all;
}

/**
 * Найновіші сітки, які ще діють: ціна не вийшла за 100 % і не дійшла до останнього рівня last. closed — скільки свічок уже закрито.
 * dir — лише сітки цього напряму (1 або −1), 0 — усі.
 */
export function liveGrids(bars, closed, most, last, dir = 0) {
  const out = [], all = closedLegs(bars, closed);
  let hi = -Infinity, lo = Infinity, i = bars.length - 1;
  for (let k = all.length - 1; k >= 0 && out.length < most; k--) {
    const g = all[k], end = g.to + (g.from - g.to) * last;
    for (; i > g.b; i--) { hi = Math.max(hi, bars[i].high); lo = Math.min(lo, bars[i].low); }
    if ((!dir || g.d === dir) && (g.d > 0 ? lo >= g.from && hi < end : hi <= g.from && lo > end)) out.push(g);
  }
  return out;
}

/**
 * Збіги: де рівні щонайменше min різних таймфреймів лежать не далі ніж на частку gap один від одного.
 * list — [{ p, tf, … }]. Спершу ті, де таймфреймів більше, далі — де рівнів більше, далі — вужчі; один рівень належить одному збігу.
 */
export function meets(list, gap, min) {
  const s = [...list].sort((a, b) => a.p - b.p), all = [];
  for (let i = 0, j = 0; i < s.length; i++) {
    while (j + 1 < s.length && s[j + 1].p <= s[i].p * (1 + gap)) j++;
    const n = new Set(s.slice(i, j + 1).map(x => x.tf)).size;
    if (n >= min) all.push({ i, j, n });
  }
  all.sort((a, b) => b.n - a.n || b.j - b.i - (a.j - a.i) || s[a.j].p / s[a.i].p - s[b.j].p / s[b.i].p);
  const out = [];
  for (const { i, j, n } of all) if (out.every(o => j < o.i || i > o.j)) out.push({ i, j, n, lo: s[i].p, hi: s[j].p, of: s.slice(i, j + 1) });
  return out;
}
