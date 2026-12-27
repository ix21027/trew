// Чверті імпульсу: найбільший рух, який ще діє, його рівні через 0.25 і ціль першого імпульсу відскоку. Рахується з денних свічок, у майбутнє не дивиться.
import { closedLegs } from './grid.js';

const SIZE = 6; // великий — рух щонайменше на стільки середніх денних розмахів
const BACK = 0.618; // повернула таку частку — це вже не відскок, а новий рух
const AGE = 200; // стільки свічок після свого кінця рух ще має значення
const FEW = 20; // з меншої історії середнього розмаху не порахувати
export const QUARTERS = [0, 0.25, 0.5, 0.75, 1];
export const REACH = [-0.18, -0.27, -0.618]; // куди доходить перший імпульс відскоку: ціль і, коли її пройдено, наступний рівень
const NEAR = [0.2, 0.32]; // де на імпульсі має лежати −0.18, щоб вона збіглася з першою чвертю

/** Повороти: край стає поворотом, коли ціна відійшла від нього на turn (у логарифмах). Останній — край руху, що триває. */
function turns(bars, turn) {
  const out = [], ln = Math.log;
  let hi = 0, lo = 0, d = 0;
  const add = (i, up) => { out.push({ i, v: up ? bars[i].high : bars[i].low }); };
  for (let i = 0; i < bars.length; i++) {
    const { high, low } = bars[i];
    if (d >= 0 && high >= bars[hi].high) hi = i;
    if (d <= 0 && low <= bars[lo].low) lo = i;
    if (d >= 0 && i > hi && ln(bars[hi].high / low) >= turn) { add(hi, true); d = -1; lo = i; }
    else if (d <= 0 && i > lo && ln(high / bars[lo].low) >= turn) { add(lo, false); d = 1; hi = i; }
  }
  if (d) add(d > 0 ? hi : lo, d > 0);
  return out;
}

/** Найдальша ціна в бік d (1 — вгору) серед свічок від from. */
function edge(bars, from, d) {
  let at = -1;
  for (let i = from; i < bars.length; i++) if (at < 0 || (d > 0 ? bars[i].high > bars[at].high : bars[i].low < bars[at].low)) at = i;
  return at < 0 ? null : { i: at, v: d > 0 ? bars[at].high : bars[at].low };
}

/** Найбільший з великих рухів, які ще діють: свого кінця ціна не перейшла і менше ніж на BACK повернулась. Немає таких — той, що триває. */
function big(bars, shut) {
  let sum = 0;
  for (let i = 0; i < shut; i++) sum += Math.log(bars[i].high / bars[i].low);
  const p = turns(bars, SIZE * sum / shut), last = bars.length - 1;
  let best = null, far = null, hi = -Infinity, lo = Infinity;
  for (let j = p.length - 1; j > 0; j--) {
    const a = p[j - 1], b = p[j], d = b.v > a.v ? 1 : -1, next = p[j + 1];
    if (next) {
      if (last - b.i > AGE) break;
      hi = Math.max(hi, next.v); lo = Math.min(lo, next.v);
      if (d > 0 ? hi > b.v : lo < b.v) continue; // рух уже продовжився далі
      if (Math.abs((d > 0 ? lo : hi) - b.v) >= BACK * Math.abs(a.v - b.v)) continue;
    }
    const size = Math.abs(Math.log(b.v / a.v));
    if (!best || size > far) { best = { a, b, d }; far = size; }
  }
  return best;
}

/**
 * Рух, у якого кінці поставила людина: a — початок, b — кінець, { t, v }; точка стоїть на краю тіні свого дня. Без b кінець — найдальша ціна після початку, у той бік, куди вона пішла далі.
 * Поставлений кінець їде далі разом із ціною, а коли вона вернулась за початок, рух уже не діє. fix — усе це сталось ще до того, як кінці поставили: вони лишаються, де є.
 * null — точки вже не діють, або їх нема серед цих свічок.
 */
function placed(bars, { a, b, fix }) {
  const seat = p => { const i = bars.findIndex(k => k.timestamp === p.t), k = bars[i]; return k ? { i, v: Math.abs(k.high - p.v) <= Math.abs(k.low - p.v) ? k.high : k.low } : null; }, A = seat(a), B = b && seat(b);
  if (!A || A.i >= bars.length - 1) return null;
  const up = edge(bars, A.i + 1, 1), dn = edge(bars, A.i + 1, -1);
  let d = up.v / A.v >= A.v / dn.v ? 1 : -1, end = d > 0 ? up : dn;
  if (B && B.i > A.i && B.v !== A.v) {
    d = B.v > A.v ? 1 : -1;
    const on = edge(bars, B.i + 1, d);
    end = fix || !on || (on.v - B.v) * d <= 0 ? B : d > 0 ? up : dn;
  }
  if ((end.v - A.v) * d <= 0) return null;
  const back = edge(bars, end.i + 1, -d);
  return !fix && back && (back.v - A.v) * d < 0 ? null : { a: A, b: end, d, own: true };
}
/** Кінці після того, як ручку k (0 — початок, 1 — кінець) перетягли в точку p; start — початок руху, що зараз на графіку, end — його кінець, коли й він поставлений рукою. null — туди не поставиш. */
export function moved(bars, k, p, start, end) {
  if (k && p.t <= start.t) return null;
  const own = k ? { a: start, b: p } : { a: p, ...(end && end.t > p.t ? { b: end } : {}) }, g = placed(bars, own), held = { ...own, fix: true }; // початок зайшов за кінець — кінець знову автоматичний
  return g && (!own.b || bars[g.b.i].timestamp === own.b.t && g.b.v === own.b.v) ? own : placed(bars, held) ? held : null;
}

/** Рівень v від 0 (кінець руху) до 1 (його початок). */
export const at = (g, v) => g.b.v + (g.a.v - g.b.v) * v;

/**
 * Імпульс { a, b, d }: a — початок (рівень 1), b — кінець (рівень 0), { i, v } — свічка й ціна; d — 1 ріст, −1 падіння.
 * first — перший імпульс відскоку { a, b, from, to }, коли він уже склався; meet — де його −0.18 лягає біля першої чверті: { lo, hi, stop, broke }.
 * stop — рівень, закриття дня за яким скасовує збіг; broke — номер свічки, що там закрилась. own — кінці, які поставила людина. shut — скільки свічок закрито.
 */
export function quarters(bars, shut, own) {
  if (shut < FEW) return null;
  const g = own && placed(bars, own) || big(bars, shut);
  if (!g) return null;
  // перший імпульс відскоку: від кінця руху до вершини, після якої за правилом автофібоначчі була повна корекція
  const tip = closedLegs(bars, shut).find(x => x.d === -g.d && x.b > g.b.i), first = tip ? { a: g.b.i, b: tip.b, from: g.b.v, to: tip.to } : null;
  if (!first) return { ...g, first, meet: null };
  const s = -g.d, price = v => first.to + (first.from - first.to) * v, [goal, past] = REACH.map(price), line = at(g, 0.25), pos = (goal - g.b.v) / (g.a.v - g.b.v);
  if (pos < NEAR[0] || pos > NEAR[1]) return { ...g, first, meet: null };
  const stop = s > 0 ? Math.max(line, past) : Math.min(line, past);
  let broke = null;
  for (let i = first.b + 1; i < shut && broke === null; i++) if ((bars[i].close - stop) * s > 0) broke = i;
  return { ...g, first, meet: { lo: Math.min(goal, line), hi: Math.max(goal, line), stop, broke } };
}
