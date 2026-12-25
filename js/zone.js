// Зони дисбалансу: пауза, де сперечались обидва боки, і різкий вихід із неї — видно, хто переміг. Повернення до краю зони — місце, де до переможця приєднуються.
// Межі — за тінями: ближня — край паузи з боку руху, дальня — протилежний край від тієї ж свічки й до виходу з паузи.
const SPAN = 14; // за скількома свічками міряємо звичайний розмах
const GO = 2, SOON = 5; // рух: за стільки свічок закриття відійшло від паузи щонайменше на два розмахи
const FIRST = 0.6, BIG = 1.3; // тіло свічки, що вийшла з паузи, і тіло, з яким свічка — вже рух, а не пауза; у розмахах
const LONG = 30, TALL = 4; // найдовша пауза, свічок, і найвища, розмахів
const AWAY = 1.5; // зона є, коли ціна відійшла від неї на півтори її висоти; повернення після цього — дотик

/** Середній розмах останніх SPAN свічок разом із розривами між ними. Сума щоразу нова: від того, звідки починається ряд, не залежить і останній знак. */
function spans(bars, n) {
  const out = new Float64Array(n), r = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const k = bars[i], c = i ? bars[i - 1].close : k.open, from = Math.max(0, i - SPAN + 1);
    r[i] = Math.max(k.high, c) - Math.min(k.low, c);
    let sum = 0;
    for (let j = from; j <= i; j++) sum += r[j];
    out[i] = sum / (i - from + 1);
  }
  return out;
}
/**
 * Доля зони після свічки k. left — ціна відійшла, seen — відходила хоч раз, hit — після цього вернулась (дотик), used — і знову відійшла.
 * out — скільки закриттів поспіль за дальньою межею; свічка, що триває, закриттям не рахується.
 */
function step(z, k, done) {
  const { s } = z, near = s * z.near, c = s * k.close, touch = (s > 0 ? k.low : -k.high) <= near;
  if (z.left && touch) { z.hit = true; z.left = false; }
  // у свічці, що торкнулась зони, не видно, що було раніше — дотик чи відхід; тому в ній дивимось лише на закриття
  if ((touch ? c : s > 0 ? k.high : -k.low) - near >= AWAY * (near - s * z.far)) { z.left = z.seen = true; z.used = z.hit; }
  if (done) z.out = c < s * z.far ? z.out + 1 : 0;
}
/**
 * Непробиті зони, від давніших. bars[0…shut) — закриті свічки, need — скільки закриттів за дальньою межею означають пробій.
 * s: 1 — покупець, −1 — продавець; a…i — свічки від початку паузи до виходу з неї; near і far — межі, ближня з боку руху.
 */
export function findZones(bars, shut, need) {
  const R = spans(bars, shut), out = [];
  for (const s of [1, -1]) {
    const hi = j => (s > 0 ? bars[j].high : -bars[j].low), lo = j => (s > 0 ? bars[j].low : -bars[j].high), cl = j => s * bars[j].close, body = j => cl(j) - s * bars[j].open;
    const big = j => Math.abs(body(j)) >= BIG * R[j - 1], tops = new Set();
    for (let i = SPAN + 1; i < shut; i++) {
      const r = R[i - 1];
      let a = i - 1, top = hi(a), low = lo(a), at = a, best = cl(i);
      if (body(i) < FIRST * r || best <= top) continue;
      for (let j = i + 1; j < Math.min(shut, i + SOON); j++) best = Math.max(best, cl(j));
      if (best < top + GO * r) continue;
      // паузу ведемо назад, доки рух лишається сильним і від її краю. Тому перші SOON свічок ближня межа ще може посунутись до ціни, далі вона стоїть
      const fits = t => t < cl(i) && t + GO * r <= best;
      if (!(big(a) && body(a) > 0)) while (a > 1 && i - a < LONG && !big(a - 1)) {
        const t = Math.max(top, hi(a - 1)), l = Math.min(low, lo(a - 1));
        if (!fits(t) || t - l > TALL * r) break;
        if (hi(--a) > top) at = a;
        top = t; low = l;
      }
      if (a > 1 && big(a - 1) && body(a - 1) > 0 && hi(a - 1) > top && fits(hi(a - 1))) top = hi(at = a - 1); // тінь свічки, якою ціна прийшла в паузу, — теж край
      const from = Math.min(a, at), both = bars.slice(from, i).map(k => Math.sign(k.close - k.open));
      if (tops.has(top) || !both.includes(1) || !both.includes(-1)) continue; // свічки одного кольору — ще сам рух, а не суперечка
      let far = Infinity;
      for (let k = big(at) && body(at) > 0 ? at + 1 : at; k <= i; k++) far = Math.min(far, lo(k));
      if (far === top) continue; // ціна стояла: зони без висоти нема
      tops.add(top);
      const z = { s, a: from, i, near: s * top, far: s * far, left: false, seen: false, hit: false, used: false, out: 0 };
      for (let k = i; k < shut && z.out < need; k++) step(z, bars[k], true);
      if (z.out < need) out.push(z);
    }
  }
  return out.sort((p, q) => p.i - q.i);
}
/** Зони, від яких ціна вже відходила, — разом зі свічкою k, що триває. */
export const liveZones = (all, k) => all.map(z => { const now = { ...z }; if (k) step(now, k, false); return now; }).filter(z => z.seen);
/** Найближчі до ціни: до n зон покупця й до n зон продавця. З тих, що перекриваються більш ніж наполовину, — лише та, до якої ціна дійде першою. */
export function nearZones(all, price, n) {
  const far = z => Math.max(0, z.s * (price - z.near)), tall = z => z.s * (z.near - z.far), over = (p, q) => Math.min(p.s * p.near, q.s * q.near) - Math.max(p.s * p.far, q.s * q.far) > Math.min(tall(p), tall(q)) / 2;
  return [1, -1].flatMap(s => {
    const out = [];
    for (const z of all.filter(z => z.s === s).sort((p, q) => far(p) - far(q) || s * (q.near - p.near))) if (out.length < n && !out.some(o => over(o, z))) out.push(z);
    return out;
  });
}
