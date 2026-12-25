// Хвилі Елліотта: рахунок веде код, а не око. Правила тверді, а пропорції й час лише вибирають між дозволеними рахунками.
// Кінці хвиль завжди стоять на найдальших цінах, тож рахунок міняється, тільки коли ціна вийшла за край.
const KEEP = 44; // стільки поворотів лишаємо у відрізку: дрібніші на хвилі цього ступеня не впливають
const LEAST = 12; // коротший за стільки свічок рух на хвилі не ділимо
const CALM = 0.6; // корекції всередині хвиль мають бути помітно менші за хвилі 2 і 4
const BRIEF = 0.08; // щонайменша тривалість корекції — така частка часу хвилі перед нею
const COST = { three: 1.5, abc: 4, one: 6, none: 12 }; // наскільки кращим має бути простіше пояснення, щоб заступити імпульс
const SURE = { 1: 0.236, 2: 0.45, 3: 0.4, 5: 0.6, C: 0.6 }; // який зворотний рух уже закінчує хвилю
const BLOCK = 250; // вікно починається з цілого блока свічок

const top = (k, d) => Math.log(d > 0 ? k.high : k.low) * d, low = (k, d) => Math.log(d > 0 ? k.low : k.high) * d; // ціна так, ніби рух угору
/** Чи край у бік d у свічки пізніший за протилежний: зростаюча спершу йде вниз, а потім угору. */
const late = (k, d) => (k.close - k.open) * d >= 0;
const edge = (k, d) => (d > 0 ? k.high : k.low);
/** Найдальша свічка в бік d від a до b; за рівних — перша. */
function peak(bars, d, a, b) {
  let at = a;
  for (let i = a + 1; i <= b; i++) if ((edge(bars[i], d) - edge(bars[at], d)) * d > 0) at = i;
  return at;
}

/** Повороти відрізка a → b, не менші за th: дно, вершина, дно … вершина. */
function zigzag(bars, d, a, b, th) {
  const out = [{ i: a, v: low(bars[a], d) }];
  let up = true, x = null;
  const step = (i, v) => {
    if (!x || (up ? v > x.v : v < x.v)) x = { i, v };
    else if (up ? x.v - v >= th : v - x.v >= th) { out.push(x); up = !up; x = { i, v }; }
  };
  for (let i = a; i <= b; i++) {
    const k = bars[i], hi = top(k, d), lo = low(k, d), end = late(k, d);
    if (i === a) { if (end) step(i, hi); continue; }
    if (end) step(i, lo);
    step(i, hi);
    if (!end && i < b) step(i, lo);
  }
  if (up && x) out.push(x);
  return out;
}
function turns(bars, d, a, b) {
  for (let th = (top(bars[b], d) - low(bars[a], d)) / 250; ; th *= 1.2) { const q = zigzag(bars, d, a, b, th); if (q.length <= KEEP) return q; }
}

/** Штраф: нуль усередині [lo, hi], далі росте, але не вище 4: одна незвична пропорція ще не псує рахунку. k — наскільки швидко. */
function off(x, lo, hi, k) {
  const y = x < lo ? (Math.log(lo / x) / k) ** 2 : x > hi ? (Math.log(x / hi) / k) ** 2 : 0;
  return y / (1 + y / 4);
}
/** Повороти q відрізка разом із тим, що про них питають багато разів. */
function leg(q) {
  const m = q.length - 1, v = q.map(p => p.v), under = Array(m + 1).fill(Infinity); // under[i] — найнижче після i
  for (let i = m - 1; i >= 0; i--) under[i] = Math.min(under[i + 1], v[i + 1]);
  const fall = q.map((_, i) => { const row = []; let hi = -Infinity, z = 0; for (let j = i; j <= m; j++) { hi = Math.max(hi, v[j]); z = Math.max(z, hi - v[j]); row[j] = z; } return row; }); // найбільша корекція від i до j
  /** Вершина між x і y і чи нема після неї до y ціни, нижчої за y. */
  const peak = (x, y) => { let a = x + 1; for (let i = x + 3; i < y; i += 2) if (v[i] > v[a]) a = i; for (let i = a + 1; i < y; i += 2) if (v[i] < v[y]) return -1; return a; };
  return { m, v, under, fall, peak, time: (x, y) => Math.max(1, q[y].i - q[x].i) };
}
/**
 * Найкращий імпульс 1-2-3-4-5 на весь відрізок. Правила: 2 не заходить за початок 1; 3 виходить за 1 і не найкоротша;
 * 4 не заходить на територію 1; 5 виходить за 3 — бо відрізок закінчується на своїй вершині.
 */
function five(q) {
  const { m, v, under, fall, peak, time: t } = leg(q), P = i => Math.exp(v[i]);
  let best = null;
  for (let b = 2; b < m - 2; b += 2) {
    const a = peak(0, b);
    if (a < 0) continue;
    for (let e = b + 2; e < m && v[e] > v[b]; e += 2) {
      const c = peak(b, e);
      if (c < 0 || v[c] <= v[a] || v[e] <= v[a] || under[e] < v[e]) continue;
      const w1 = v[a] - v[0], w2 = v[a] - v[b], w3 = v[c] - v[b], w4 = v[c] - v[e], w5 = v[m] - v[e], [l1, l3, l5] = [[0, a], [b, c], [e, m]].map(([x, y]) => Math.abs(P(y) - P(x)));
      if ((w3 < w1 && w3 < w5) || (l3 < l1 && l3 < l5)) continue; // і у відсотках, і в пунктах
      const T = t(0, m), t2 = t(a, b), t4 = t(c, e), small = Math.min(w2, w4), deep = Math.max(fall[0][a], fall[b][c], fall[e][m]);
      const cost = off(w2 / w1, 0.38, 0.79, 0.35) + off(w4 / w3, 0.2, 0.5, 0.35) + off(w3 / w1, 1, 4.5, 0.5) + off(w5 / w3, 0.35, 1.1, 0.5) + off(deep / small, 0, CALM, 0.35)
        + off(t2 / t4, 0.25, 4, 0.8) + off(Math.min(t2, t4) / T, 0.02, 1, 0.5) + off(Math.min(t(0, a), t(b, c), t(e, m)) / T, 0.05, 1, 0.6);
      if (!best || cost < best.cost) best = { cost, at: [a, b, c, e, m].map(k => q[k].i), small };
    }
  }
  return best;
}
/** Найкращі три хвилі на весь відрізок: 1-2-3 (push) або A-B-C. */
function three(q, push) {
  const { m, v, under, fall, peak, time: t } = leg(q);
  let best = null;
  for (let b = 2; b < m; b += 2) {
    const a = peak(0, b);
    if (a < 0 || under[b] < v[b]) continue;
    const w1 = v[a] - v[0], w2 = v[a] - v[b], w3 = v[m] - v[b];
    if (push && w3 < w1) continue;
    const cost = off(w2 / w1, 0.38, 0.79, 0.35) + (push ? off(w3 / w1, 1.3, 4.5, 0.4) : off(w3 / w1, 0.6, 1.8, 0.4)) + off(Math.max(fall[0][a], fall[b][m]) / w2, 0, CALM, 0.35) + off(t(a, b) / t(0, m), 0.04, 0.7, 0.6);
    if (!best || cost < best.cost) best = { cost, at: [a, b, m].map(k => q[k].i), small: w2, one: v[a] };
  }
  return best;
}

/**
 * Один візерунок від свічки s у бік d: його завершені хвилі marks і або та, що триває (now), або що буде далі (next).
 * kind: 5 — чекаємо імпульс, 3 — корекцію, 0 — невідомо; prev — скільки свічок тривав імпульс перед корекцією.
 */
function pattern(bars, last, s, d, kind, prev = 0) {
  const then = (i, d) => (late(bars[i], d) ? i : i + 1), far = (i, d) => (then(i, d) > last ? -1 : peak(bars, d, then(i, d), last)); // найдальша ціна в бік d після краю свічки i
  const e = far(s, d);
  if (e < 0) return null;
  const T = i => top(bars[i], d), L = i => low(bars[i], d), all = T(e) - L(s);
  if (!(all > 0)) return null;
  const x = far(e, -d), back = x < 0 ? 0 : T(e) - L(x), y = x < 0 ? -1 : far(x, d), rise = y < 0 ? 0 : T(y) - L(x); // відкат після вершини і підйом після відкату
  const q = e - s >= LEAST ? turns(bars, d, s, e) : [], imp = five(q), plans = [];
  const plan = (id, cost, names, at, end, then) => plans.push({ id, cost, end, then, marks: at.map((i, k) => ({ t: names[k], i, d: k % 2 ? -d : d })) });
  if (kind !== 3) {
    const run = three(q, true);
    if (imp) plan('five', imp.cost, '12345', imp.at, back >= SURE[5] * imp.small);
    if (run && T(e) - back > run.one) plan('three', run.cost + COST.three, '123', run.at, back >= SURE[3] * run.small, '45');
  }
  if (kind !== 5) {
    const abc = three(q, false);
    if (abc && e - s >= prev * BRIEF) plan('abc', abc.cost + (kind ? 0 : COST.abc), 'ABC', abc.at, back >= SURE.C * abc.small); // коротша — це ще тільки перша хвиля корекції
  }
  plan('one', kind === 3 ? Math.min(COST.one, (imp?.cost ?? 99) + 1) : kind ? COST.one : COST.none, kind === 3 ? 'A' : '1', [e], back >= SURE[1] * all, kind === 3 ? 'BC' : '23');
  const p = plans.reduce((a, b) => (b.cost < a.cost ? b : a)), { marks } = p;
  if (!p.end) return { marks: marks.slice(0, -1), now: { t: marks.at(-1).t, i: marks.at(-2)?.i ?? s, d, tip: e } };
  if (!p.then) return { marks, next: { s: e, d: -d, kind: p.id === 'five' ? 3 : 5 } };
  const before = p.id === 'three' ? marks[1].i - marks[0].i : e - s; // час 4 рівняємо з часом 2, а час 2 і B — із хвилею перед ними
  if (rise < SURE[2] * back || x - e < before * BRIEF) return { marks, now: { t: p.then[0], i: e, d: -d, tip: x } };
  return { marks: [...marks, { t: p.then[0], i: x, d: -d }], now: { t: p.then[1], i: x, d, tip: y } };
}

// Куди зазвичай доходить хвиля: 2, 4, A і B повертають частку попередньої, 3 і 5 міряють першою, C — хвилею A
const WAY = { 2: [0.5, 0.618, 0.786], 3: [1.618, 2.618, 4.236], 4: [0.382, 0.5, 0.618], 5: [1, 1.618, 2.618], A: [0.382, 0.5, 0.618], B: [0.5, 0.618, 0.786], C: [1, 1.618, 2.618] };
const NEXT = { 1: '2', 2: '3', 3: '4', 4: '5', A: 'B', B: 'C' }; // 5 і C — кінець візерунка
/**
 * Ціни для хвилі t у бік d: all — звичні цілі, від ближчої; stop — за нею підпис хибний; need — далі за неї хвиля мусить дійти, wall — до неї дійти не може.
 * ps — ціни поворотів від початку візерунка, tip — найдальша ціна хвилі.
 */
function reach(t, d, ps, tip) {
  const at = k => ps.at(-k), push = '35C'.includes(t), stop = t === '2' || t === 'B' ? at(2) : t === '4' ? at(3) : at(1), [a, b] = { 2: [2, 1], 3: [3, 2], 4: [2, 1], 5: [5, 4], A: [6, 1], B: [2, 1], C: [3, 2] }[t]?.map(at) ?? [];
  if (!(a > 0)) return { all: [], stop, need: tip, wall: d * Infinity };
  let wall = '24B'.includes(t) ? stop : d * Infinity; // 2, 4 і B не доходять до зламу
  // третя не буває найкоротшою: коли вона коротша за першу, п’ята має бути коротшою за неї — і у відсотках, і в пунктах
  if (t === '5') for (const [short, end] of [[at(2) / at(3) < b / a === d > 0, at(1) * (at(2) / at(3))], [(at(2) - at(3)) * d < (b - a) * d, at(1) + at(2) - at(3)]]) if (short) wall = d * Math.min(d * wall, d * end);
  return {
    all: WAY[t].map(r => (push ? at(1) * (b / a) ** r : b + (a - b) * r)), // довгі рухи міряємо відсотками, відкати — як сітка Фібоначчі
    stop, wall, need: push ? d * Math.max(d * tip, d * at(2)) : tip, // 3, 5 і C мають вийти за попередню вершину
  };
}
const within = (d, need, wall) => p => (p - need) * d > 0 && (wall - p) * d > 0;
/** stop — ціна, за якою підпис хвилі, що триває, вже хибний; goal — найближча ціль, до якої вона ще не дійшла. */
function aims(t, d, ps, tip) {
  const { all, stop, need, wall } = reach(t, d, ps, tip), goal = all.find(within(d, need, wall));
  return { stop, ...(all.length && { goal }) };
}
/**
 * Що далі за рахунком count(): path — повороти від хвилі, що триває на ступені g, до кінця його візерунка, { t, d, p, to }: p — найближча звична ціль, to — наступна за нею.
 * Остання хвиля візерунка закінчується разом із хвилею старшого ступеня, тому ціна в них одна. goals — цілі ступенів за цим продовженням.
 */
export function ahead(ws, g) {
  const prices = k => [ws[k].start, ...ws[k].marks].map(m => m.p), ps = prices(g), path = [], goals = new Map();
  let { t, d, end: tip } = ws[g].now;
  for (let first = true; t; first = false, t = NEXT[t], d = -d) {
    const own = reach(t, d, ps, tip), up = [], limits = () => ['need', 'wall'].map((f, i) => d * Math[i ? 'min' : 'max'](...[own, ...up].map(x => d * x[f])));
    if (!own.all.length) break; // першу хвилю ще нема чим міряти
    if (!NEXT[t]) for (let k = g - 1; k >= 0 && ws[k].now.t && ws[k].now.d === d; k--) { const w = ws[k].now; up.push({ k, ...reach(w.t, d, prices(k), w.end) }); if (NEXT[w.t]) break; }
    let [need, wall] = limits();
    while (up.length && (wall - need) * d <= 0) { up.pop(); [need, wall] = limits(); } // разом не виходить: старша хвиля піде далі сама
    const fits = within(d, need, wall), near = own.all.find(fits), next = p => own.all.find(x => fits(x) && (x - p) * d > 0), elder = up.flatMap(x => x.all).filter(fits).sort((x, y) => (x - y) * d);
    let p = elder.find(x => (x - near) * d >= 0 && (next(near) - x) * d >= 0) ?? near ?? elder[0];
    if (p === undefined && first && (tip - need) * d >= 0) { ps.push(tip); continue; } // усі звичні цілі пройдено: поворот — там, куди вона вже дійшла
    p ??= Number.isFinite(wall) ? (need + wall) / 2 : need;
    path.push({ t, d, p, to: next(p) }); ps.push(tip = p);
    if (first) goals.set(g, p);
    for (const { k } of up) goals.set(k, p);
  }
  return { path, goals };
}

/** Перша свічка вікна. Воно зсувається цілими блоками, а не щосвічки: інакше разом із початком щоразу їхав би й рахунок. ms — довжина свічки. */
export function anchor(bars, ms) {
  if (bars.length < 1000) return 0;
  const block = k => Math.floor(k.timestamp / ms / BLOCK);
  return Math.max(0, bars.findIndex((k, i) => i && block(k) !== block(bars[i - 1])));
}
/**
 * Рахунок свічок bars[from … closed): до deep ступенів, від старшого. Молодший ділить хвилю, що триває на старшому.
 * marks — кінці завершених хвиль { t, i, d, p }: d — 1 на верху свічки, −1 на низу; start — звідки рахуємо;
 * now — хвиля, що триває: від свічки i в бік d, найдалі дійшла до tip (−1 — ще нікуди); t порожнє, коли візерунок завершено, а нового ще не видно.
 */
export function count(bars, closed, from = 0, deep = 3) {
  const last = closed - 1, out = [], P = (i, d) => edge(bars[i], d);
  if (last - from < LEAST) return out;
  const hi = peak(bars, 1, from, last), lo = peak(bars, -1, from, last);
  let s = Math.min(hi, lo), d = hi > lo ? 1 : -1, kind = 0;
  while (hi !== lo && out.length < deep) {
    const start = { i: s, d: -d, p: P(s, -d) }, own = [];
    let p = pattern(bars, last, s, d, kind);
    if (p?.next?.kind === 3) { own.push(...p.marks); const long = p.next.s - s; ({ s, d, kind } = p.next); p = pattern(bars, last, s, d, kind, long); } // після імпульсу — корекція того самого ступеня
    if (p) own.push(...p.marks); else if (!own.length) break;
    const now = p?.now ?? (p ? { t: '', i: p.next.s, d: p.next.d, tip: p.next.s } : { t: 'A', i: s, d, tip: -1 });
    if (own.length || !out.at(-1)?.now.t) { // без жодної завершеної хвилі молодший ступінь нічого не додає
      const marks = own.map(m => ({ ...m, p: P(m.i, m.d) })), end = marks.at(-1) ?? start, tip = now.t && now.tip >= 0 ? P(now.tip, now.d) : end.p; // хвиля може початись і дійти до краю в одній свічці
      out.push({ start, marks, now: { ...now, p: end.p, end: tip, ...(now.t && aims(now.t, now.d, [start, ...marks].map(m => m.p), tip)) } });
    } else break;
    if (last - now.i < LEAST) break;
    ({ i: s, d } = now); kind = now.t && '24B'.includes(now.t) ? 3 : 5;
  }
  return out;
}
/** Підпис хвилі на ступені deg: (1) (A), 1 A, i a. */
export const label = (t, deg) => (deg === 0 ? `(${t})` : deg === 1 ? t : { 1: 'i', 2: 'ii', 3: 'iii', 4: 'iv', 5: 'v', A: 'a', B: 'b', C: 'c' }[t]);
