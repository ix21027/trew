// Зони корекції: на яких рівнях закінчувались відскоки минулого великого падіння і де ті самі рівні на теперішньому. Рахується з усієї денної історії, у майбутнє не дивиться.

const HALF = 0.5; // велике падіння — щонайменше вдвічі
const TRIPLE = 3; // день закрився втричі вище за найнижче закриття — падіння скінчилось
const DEEP = 0.3, LONG = 150, EDGE = 20; // з яким порівнюємо: лишилось не більше 30 % ціни, від вершини до дна щонайменше 150 днів, а вершина — не на самому початку історії, бо там її могло обрізати
const BOUNCE = 3.5; // корекція — відскок щонайменше на стільки середніх денних розмахів
const SIZE = 6; // теперішнє падіння — щонайменше на стільки середніх денних розмахів
const FEW = 20, YEAR = 365; // зі скількох закритих днів рахуємо середній розмах: щонайменше і щонайбільше
const JOIN = 0.03; // рівні, що вміщаються в таку частку падіння, — одна зона

/** Середній денний розмах свічок [from, to) у логарифмах. */
const range = (bars, from, to) => { let sum = 0; for (let i = from; i < to; i++) sum += Math.log(bars[i].high / bars[i].low); return sum / (to - from); };

/** Великі падіння: { top, low } — номери свічок вершини й дна. past — ті, що скінчились: новим максимумом або закриттям утричі вище; now — від останньої вершини, хай яке воно поки мале. */
function falls(bars, shut) {
  const past = [];
  let top, low, least, on;
  const from = i => { top = low = i; least = Infinity; on = false; };
  from(0);
  for (let i = 1; i < bars.length; i++) {
    const k = bars[i];
    if (k.high >= bars[top].high) { if (on) past.push({ top, low }); from(i); continue; }
    if (low === top || k.low < bars[low].low) low = i;
    on ||= bars[low].low <= HALF * bars[top].high;
    if (i >= shut) continue;
    least = Math.min(least, k.close);
    if (on && k.close >= TRIPLE * least) { past.push({ top, low }); from(i = low); } // нова вершина могла стати ще до цього дня, тож шукаємо її від дна
  }
  return { past, now: low > top ? { top, low } : null };
}

/** Корекції падіння: { low, top, r } — номери свічок, від якого низу відскок пішов і де закінчився, та рівень його вершини: 0 — вершина падіння, 1 — той низ. */
function bounces(bars, { top, low }) {
  const from = bars[top].high, least = BOUNCE * range(bars, top, low + 1), out = [];
  let a = top + 1, b = 0;
  for (let i = a + 1; i <= low; i++) {
    if (bars[i].low < bars[a].low) {
      if (b && Math.log(bars[b].high / bars[a].low) >= least) out.push({ low: a, top: b, r: (from - bars[b].high) / (from - bars[a].low) });
      a = i; b = 0;
    } else if (!b || bars[i].high > bars[b].high) b = i;
  }
  return out;
}

/**
 * Падіння, у якого кінці поставила людина: a — вершина, b — низ, { t, v }; точка стоїть на краю тіні свого дня. Без b низ — найнижча ціна після вершини.
 * Поставлений низ їде далі разом із ціною, а коли вона вернулась за вершину, падіння вже не діє. fix — усе це сталось ще до того, як кінці поставили: вони лишаються, де є.
 * null — точки вже не діють, або їх нема серед цих свічок.
 */
function placed(bars, { a, b, fix }) {
  const seat = p => bars.findIndex(k => k.timestamp === p.t), top = seat(a), put = b ? seat(b) : -1;
  if (top < 0 || top >= bars.length - 1) return null;
  let low = top + 1, high = top + 1;
  for (let i = top + 1; i < bars.length; i++) { if (bars[i].low < bars[low].low) low = i; if (bars[i].high > bars[high].high) high = i; }
  if (put > top && (fix || bars[put].low <= bars[low].low)) low = put;
  return bars[low].low >= bars[top].high || !fix && bars[high].high > bars[top].high ? null : { top, low, own: true };
}
/** Кінці після того, як ручку k (0 — вершина, 1 — низ) перетягли на день t; top — час вершини, що зараз на графіку, low — час низу, коли й він поставлений рукою. null — туди не поставиш. */
export function moved(bars, k, t, top, low) {
  if (k && t <= top) return null;
  const day = x => bars.find(b => b.timestamp === x), own = k ? { a: { t: top, v: day(top)?.high }, b: { t, v: day(t)?.low } } : { a: { t, v: day(t)?.high }, ...(low > t && { b: { t: low, v: day(low)?.low } }) };
  const g = placed(bars, own), held = { ...own, fix: true };
  return g && (!own.b || bars[g.low].timestamp === own.b.t) ? own : placed(bars, held) ? held : null; // нижчий низ чи вища вершина вже були — кінці лишаються, де поставлено
}

/**
 * Теперішнє падіння і зони з минулого. a — вершина (рівень 0), b — низ (рівень 1), { i, v } — свічка й ціна; own — кінці поставила людина.
 * was — минуле велике падіння { a, b, all }, all — його корекції { i, v, r, from }, from — низ, від якого вона пішла. zones — від найнижчої: { lo, hi, of } — ціни меж і корекції, з яких вона склалась; over — день уже закрився вище.
 * next — номер зони, яка тепер найближча; −1 — усі пройдено. Нема великого падіння — null, нема з чим порівняти — без was.
 */
export function echo(bars, shut, own) {
  if (shut < FEW) return null;
  const { past, now } = falls(bars, shut), g = own && placed(bars, own) || now;
  if (!g || !g.own && Math.log(bars[g.top].high / bars[g.low].low) < SIZE * range(bars, Math.max(0, shut - YEAR), shut)) return null;
  const a = { i: g.top, v: bars[g.top].high }, b = { i: g.low, v: bars[g.low].low }, out = { a, b, own: !!g.own };
  const was = past.filter(f => f.low < g.top && f.top >= EDGE && f.low - f.top >= LONG && bars[f.low].low <= DEEP * bars[f.top].high).map(f => ({ ...f, all: bounces(bars, f) })).filter(f => f.all.length > 1).at(-1);
  if (!was) return out;
  const zones = [];
  let best = 0;
  for (let i = g.low + 1; i < shut; i++) best = Math.max(best, bars[i].close);
  for (const x of [...was.all].sort((p, q) => q.r - p.r)) { // від найнижчої ціни
    const p = a.v - (a.v - b.v) * x.r, z = zones.at(-1), one = { i: x.top, v: bars[x.top].high, r: x.r, p };
    if (z && z.of[0].r - x.r <= JOIN) { z.of.push(one); z.hi = p; } else zones.push({ lo: p, hi: p, of: [one] });
  }
  for (const z of zones) z.over = best > z.hi;
  return { ...out, was: { a: { i: was.top, v: bars[was.top].high }, b: { i: was.low, v: bars[was.low].low }, all: was.all.map(x => ({ i: x.top, v: bars[x.top].high, r: x.r, from: { i: x.low, v: bars[x.low].low } })) }, zones, next: zones.findIndex(z => !z.over) };
}
