// Трендові лінії: точки на тінях свічок, усередині свого відрізка лінія не перетинає жодної свічки.
const NEED = 3; // стільки старших свічок має бути від першої точки до кінця відрізка
const CYCLE = 12; // скільки місяців має простояти вершина, щоб її лінії лишились після нової

export const month = ts => { const d = new Date(ts); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export const day = ts => Math.floor(ts / 864e5);

const peak = (bars, d, a, b) => { // найдальша свічка в бік d; за рівних — перша
  let at = a;
  for (let i = a + 1; i <= b; i++) if (d > 0 ? bars[i].high > bars[at].high : bars[i].low < bars[at].low) at = i;
  return at;
};
/** Відрізки від свічки i: до найдальшого краю в бік d, від нього — до найдальшого назад, і так до останньої свічки. */
function swings(bars, i, d) {
  const out = [], last = bars.length - 1;
  for (; i < last; d = -d) {
    const b = peak(bars, d, i, last);
    if (b === i) break;
    out.push({ d, a: i, b }); i = b;
  }
  return out;
}
/** Відрізки всієї історії: дно → вершина → дно після неї → вершина після того дна… d: 1 — ріст, −1 — падіння. */
export function spans(bars) {
  if (bars.length < 2) return [];
  const top = peak(bars, 1, 0, bars.length - 1), low = peak(bars, -1, 0, top);
  return [...(low < top ? [{ d: 1, a: low, b: top }] : []), ...swings(bars, top, -1)];
}

/**
 * Лінії відрізка: за ростом по мінімумах, за падінням по максимумах. Кожна наступна виходить із другої точки попередньої.
 * unit — номер старшої свічки за часом: обидві точки мають бути в різних. rest — де ліній уже не буває: до кінця лишилось замало старших свічок.
 */
export function chain(bars, { d, a, b }, unit) {
  const v = i => (d > 0 ? bars[i].low : -bars[i].high), st = [], lines = [];
  for (let i = a; i <= b; i++) {
    while (st.length > 1 && (v(st.at(-1)) - v(st.at(-2))) * (i - st.at(-1)) >= (v(i) - v(st.at(-1))) * (st.at(-1) - st.at(-2))) st.pop();
    st.push(i);
  }
  const end = unit(bars[b].timestamp);
  let k = 0;
  for (; k + 1 < st.length && end - unit(bars[st[k]].timestamp) >= NEED - 1; k++) {
    const [p, q] = [st[k], st[k + 1]];
    if (q !== b && unit(bars[p].timestamp) !== unit(bars[q].timestamp)) lines.push({ d, a: p, b: q, from: v(p) * d, to: v(q) * d });
  }
  return { lines, rest: st[k] };
}
/** Ціна лінії там, де стоїть свічка i; i буває й дробовим, і поза свічками. */
export const priceAt = (l, i) => l.from + ((l.to - l.from) * (i - l.a)) / (l.b - l.a);

/** Остання вершина (чи дно) відрізка, яку оновили не раніше ніж за CYCLE місяців, — кінець минулого циклу. */
function cycle(bars, { d, a, b }) {
  let best = -1;
  for (let i = a, at = a; i <= b; i++) if (d > 0 ? bars[i].high > bars[at].high : bars[i].low < bars[at].low) {
    if (month(bars[i].timestamp) - month(bars[at].timestamp) >= CYCLE) best = at;
    at = i;
  }
  return best;
}

/**
 * Лінії, до яких ціна ще може дійти без нового краю відрізка: після нового краю їх перебудовують. now — номер свічки, що триває.
 * old — чи лишати лінії минулого циклу. Повертає й хвости відрізків, де для ліній цього рівня замало свічок.
 */
export function trendLines(bars, now, unit, { old = false, among = spans(bars) } = {}) {
  const lines = [], tails = [];
  for (const s of among) {
    const { lines: own, rest } = chain(bars, s, unit), c = old ? cycle(bars, s) : -1, far = s.d > 0 ? bars[s.b].high : bars[s.b].low;
    const past = c > s.a ? chain(bars, { ...s, b: c }, unit).lines.filter(l => !own.some(o => o.a === l.a && o.b === l.b)).map(l => ({ ...l, old: true })) : [];
    for (const l of [...own, ...past]) { const p = priceAt(l, now); if (p > 0 && (s.d > 0 ? p < far : p > far)) lines.push({ ...l, now: p }); }
    tails.push({ d: s.d, a: rest, b: s.b });
  }
  return { lines, tails };
}
/**
 * Денні лінії — там, де місячним уже замало свічок: від точки, на якій вони скінчились, далі по дрібніших свічках fine.
 * tails — хвости від trendLines(bars).
 */
export function finer(bars, tails, fine, now) {
  const t = tails.find(t => bars[t.a].timestamp >= fine[0]?.timestamp);
  if (!t) return [];
  const from = bars[t.a].timestamp, i = fine.findIndex(k => k.timestamp >= from), end = fine.findIndex(k => k.timestamp >= from + 864e5);
  return trendLines(fine, now, day, { among: swings(fine, peak(fine, -t.d, i, end < 0 ? fine.length - 1 : end - 1), t.d) }).lines;
}
/** Найближчі до ціни: по n вище й нижче. */
export function nearest(lines, price, n) {
  const up = lines.filter(l => l.now > price).sort((p, q) => p.now - q.now), dn = lines.filter(l => l.now <= price).sort((p, q) => q.now - p.now);
  return [...up.slice(0, n).reverse(), ...dn.slice(0, n)];
}

/** Номер свічки для часу t — дробовий, коли t усередині свічки чи за краєм ряду; step — довжина свічки за краєм. timeAt — навпаки. */
export function indexAt(bars, t, step) {
  let lo = 0, hi = bars.length - 1;
  if (t <= bars[0].timestamp) return (t - bars[0].timestamp) / step;
  if (t >= bars[hi].timestamp) return hi + (t - bars[hi].timestamp) / step;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (bars[m].timestamp <= t) lo = m; else hi = m; }
  return lo + (t - bars[lo].timestamp) / (bars[hi].timestamp - bars[lo].timestamp);
}
export function timeAt(bars, i, step) {
  const n = bars.length - 1, k = Math.floor(i);
  if (i <= 0) return bars[0].timestamp + i * step;
  if (k >= n) return bars[n].timestamp + (i - n) * step;
  return bars[k].timestamp + (i - k) * (bars[k + 1].timestamp - bars[k].timestamp);
}
