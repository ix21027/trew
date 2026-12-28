// Технічні фігури: точки — на тінях свічок, рішення — за закриттями. Рахунок іде свічка за свічкою й уперед не дивиться,
// тож фігура з’являється тоді, коли її вже справді було видно, і не зникає без причини: ціль, злам або вийшов час.
const USUAL = 30; // за скількома свічками міряємо звичайний розмах
const TURN = [3, 6, 12]; // поворот — край серед стількох свічок з кожного боку: дрібні, середні й великі фігури
const LONG = 60, MOST = 24; // найдовша лінія, у розмірах повороту, і скільки ліній тримаємо з кожного боку
const WICK = 0.35, NEAR = 0.4, SHUT = 0.15; // у розмахах: на скільки тінь може вийти за лінію; як близько поворот — уже дотик; на скільки далі має закритись свічка, щоб це був пробій
const TALL = 3.5; // нижча за стільки розмахів фігура — ще шум
const FLAT = 0.15; // лінія горизонтальна, коли за всю фігуру зсунулась не більше ніж на таку частку її висоти
const REST = [5, 24], POLE = 12; // прапор: скільки свічок триває пауза й найдовше древко

/** Звичайний розмах свічки разом із розривом перед нею — медіана: один сплеск не робить широкими всі допуски. */
export function usual(bars, n) {
  const all = new Float64Array(n), out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const k = bars[i], c = i ? bars[i - 1].close : k.open;
    all[i] = Math.max(k.high, c) - Math.min(k.low, c);
    const last = all.slice(Math.max(0, i - USUAL + 1), i + 1).sort();
    out[i] = last[last.length >> 1];
  }
  return out;
}
/** Ціни з боку d: x — край у цей бік, v — протилежний, c — закриття. Для d = −1 усе дзеркальне, тож низ стає верхом і правила написано один раз. */
export function mirror(bars, n, d) {
  const x = new Float64Array(n), v = new Float64Array(n), c = new Float64Array(n);
  for (let i = 0; i < n; i++) { const k = bars[i]; x[i] = d > 0 ? k.high : -k.low; v[i] = d > 0 ? k.low : -k.high; c[i] = d * k.close; }
  return { x, v, c };
}
const topOf = (l, a, b) => { let at = a; for (let i = a + 1; i <= b; i++) if (l[i] > l[at]) at = i; return at; }, lowOf = (l, a, b) => { let at = a; for (let i = a + 1; i <= b; i++) if (l[i] < l[at]) at = i; return at; };
/** Ціна лінії { a, p, m } на свічці i: p — ціна на свічці a, m — нахил на свічку. */
export const priceAt = (l, i) => l.p + l.m * (i - l.a);
const flat = (a, p) => ({ a, b: a, p, m: 0 }), real = (d, l) => (d > 0 ? l : { ...l, p: -l.p, m: -l.m }); // real — лінія з дзеркала у звичайні ціни
const part = (x, lo, hi) => Math.max(0, Math.min(1, (x - lo) / (hi - lo))), bulk = r => part(Math.log(r), Math.log(TALL), Math.log(20)); // частки оцінки: 0 — на межі дозволеного, 1 — зразкова

/**
 * Усі фігури закритих свічок bars[0…shut), у порядку появи. Кожна:
 * kind — вид; s — перша свічка, e — остання, що її склала; way — куди фігура зазвичай виходить: 1, −1 або 0 — в обидва боки; one — інший вихід її ламає;
 * top і low — межі (лінії); pts — повороти { i, d }, з яких її складено; size — висота, від якої міряємо ціль; fit — наскільки чітка форма, 0…1;
 * state: 'open' — ще складається, 'out' — пробита, 'done' — дійшла до цілі, 'bad' — зламана, 'late' — вийшов час;
 * born — свічка, з якої фігуру видно; at і d — свічка й бік пробою; level, goal, stop — ціни пробою, цілі й зламу; end — де все скінчилось.
 */
export function findFigures(bars, shut) {
  const n = shut, R = usual(bars, n), M = { 1: mirror(bars, n, 1), '-1': mirror(bars, n, -1) }, live = new Set();
  let out = [];

  function end(f, t, state) { f.state = state; f.end = t; live.delete(f); }
  /** Доля фігури на свічці t. */
  function step(f, t) {
    const c = bars[t].close;
    if (f.state === 'open') {
      const u = priceAt(f.top, t), l = priceAt(f.low, t), eps = SHUT * R[t], d = c > u + eps ? 1 : c < l - eps ? -1 : 0;
      if (d && f.one && d !== f.way) return end(f, t, 'bad'); // вершина, дно, прапор і чашка мають лише один вихід
      if (!d) { if (t > f.until || u - l < f.thin) end(f, t, 'late'); return; }
      Object.assign(f, { state: 'out', at: t, d, level: d > 0 ? u : l, stop: f.grip === undefined ? (d > 0 ? l : u) : d * M[d].v[lowOf(M[d].v, f.grip, t)] });
      const goal = f.level + d * f.size;
      if (goal > 0) f.goal = goal;
    }
    if (f.goal && (bars[t][f.d > 0 ? 'high' : 'low'] - f.goal) * f.d >= 0) end(f, t, 'done');
    else if ((c - f.stop) * f.d < 0) end(f, t, 'bad');
    else if (t - f.at > Math.max(20, f.at - f.s)) end(f, t, 'late');
  }
  /** Нова фігура, яку видно зі свічки t. Свічки після останнього повороту вона вже прожила: їх треба пройти. */
  function add(f, t) {
    f.born = t; f.state = 'open'; out.push(f); live.add(f);
    for (let i = f.e + 1; i <= t && live.has(f); i++) step(f, i);
  }

  // ------------------------------------------------ дві лінії: трикутники, клини, прямокутники, канали

  const turns = TURN.map(() => ({ 1: [], '-1': [] })), lines = TURN.map(() => ({ 1: [], '-1': [] }));
  const over = (l, { x, c }, i) => { const p = priceAt(l, i); return x[i] > p + WICK * R[i] || c[i] > p + SHUT * R[i]; };
  /** Лінії, яких торкнувся новий поворот i: давні й ті, що ним закінчуються. Від першої точки до t за лінію не виходить жодна свічка. */
  function touch(own, side, m, k, i, t) {
    const { x } = m, on = (l, j) => Math.abs(x[j] - priceAt(l, j)) <= NEAR * R[j];
    for (const l of own) if (on(l, i)) l.hits.push(i);
    for (const a of side) {
      if (i - a < 2 * k) continue;
      const l = { a, b: i, p: x[a], m: (x[i] - x[a]) / (i - a) };
      let j = a + 1;
      while (j <= t && !over(l, m, j)) j++;
      if (j > t) own.push({ ...l, hits: [...side.filter(p => p >= a && on(l, p)), i] });
    }
    if (own.length > MOST) own.sort((p, q) => q.hits.length - p.hits.length || q.b - p.b).length = MOST;
  }
  /** Фігура з верхньої лінії u та нижньої l (вона в дзеркалі), якщо вони складають фігуру. */
  function shape(u, l, k, t) {
    const s = Math.max(u.a, l.a), len = t - s;
    if (len < 5 * k || len < 0.5 * (t - Math.min(u.a, l.a))) return null; // краї мають початись не надто далеко один від одного
    const us = priceAt(u, s), ls = -priceAt(l, s), ue = priceAt(u, t), le = -priceAt(l, t), hs = us - ls, he = ue - le, H = Math.max(hs, he);
    if (!(he > 0) || H < TALL * R[s]) return null;
    const du = (ue - us) / H, dl = (le - ls) / H, q = he / hs, fu = Math.abs(du) <= FLAT, fl = Math.abs(dl) <= FLAT;
    let kind = null, way = 0;
    if (q <= 0.75) { // сходяться
      if (fu && dl > 0) [kind, way] = ['ascend', 1];
      else if (fl && du < 0) [kind, way] = ['descend', -1];
      else if (du < 0 && dl > 0) kind = 'symmetric';
      else if (du > 0 && dl > 0) [kind, way] = ['rising', -1];
      else if (du < 0 && dl < 0) [kind, way] = ['falling', 1];
    } else if (q <= 1.33) {
      if (fu && fl) kind = 'rectangle';
      else if (du > FLAT && dl > FLAT) kind = 'channelUp';
      else if (du < -FLAT && dl < -FLAT) kind = 'channelDown';
    }
    if (!kind) return null;
    const up = u.hits.filter(i => i >= s), dn = l.hits.filter(i => i >= s), sum = up.length + dn.length;
    if (up.length < 2 || dn.length < 2 || sum < 5 || Math.min(up.at(-1), dn.at(-1)) < s + 0.4 * len) return null;
    const pts = [...up.map(i => ({ i, d: 1 })), ...dn.map(i => ({ i, d: -1 }))].sort((p, q) => p.i - q.i || q.d - p.d);
    let swaps = 0, miss = 0;
    pts.forEach((p, j) => { if (j && p.d !== pts[j - 1].d) swaps++; miss += Math.abs(M[p.d].x[p.i] - priceAt(p.d > 0 ? u : l, p.i)) / R[p.i] / sum; });
    if (swaps < 3) return null; // ціна має ходити від межі до межі, а не лежати біля однієї
    return {
      kind, way, s, e: pts.at(-1).i, pts, top: { a: u.a, b: u.b, p: u.p, m: u.m }, low: { a: l.a, b: l.b, p: -l.p, m: -l.m }, two: true, size: kind.startsWith('channel') ? he : H, thin: q <= 0.75 ? 0.15 * H : 0, until: t + Math.max(len, 5 * k),
      fit: 0.35 * part(sum, 3, 9) + 0.25 * (1 - miss / NEAR) + 0.2 * part(swaps / (sum - 1), 0.4, 1) + 0.2 * bulk(H / R[s]),
    };
  }
  /** Чи це та сама фігура, лише уточнена: проміжки перекриваються, і межі стоять поруч. */
  const same = (f, g, t) => (t - Math.max(f.s, g.s)) / (t - Math.min(f.s, g.s)) > 0.5 && ['top', 'low'].every(l => [Math.max(f.s, g.s), t].every(i => Math.abs(priceAt(f[l], i) - priceAt(g[l], i)) < 0.25 * Math.max(f.size, g.size)));
  /** Пари ліній, де хоч однієї щойно торкнувся поворот i. */
  function pair(own, k, i, t) {
    const all = [], hit = l => l.hits.at(-1) === i;
    for (const u of own[1]) { const a = hit(u); for (const l of own[-1]) if (a || hit(l)) { const f = shape(u, l, k, t); if (f) all.push(f); } }
    for (const f of all.sort((p, q) => q.fit - p.fit)) {
      let old = null;
      for (const g of live) if (g.two && g.state === 'open' && same(f, g, t)) { old = g; break; }
      if (!old) add(f, t); else if (f.fit > old.fit) Object.assign(old, f);
    }
  }

  // ------------------------------------------------ вершини й дна, голова й плечі, чашка

  const wait = new Set(), known = new Map(); // wait — остання вершина вже є, але ціна від неї ще майже не відійшла; known — вид і остання вершина → найкраща фігура: ту саму бачать кілька розмірів повороту
  function propose(f, d, need) {
    const key = f.kind + f.e, old = known.get(key);
    if (old) {
      if (old.fit >= f.fit || (old.state && old.state !== 'open')) return;
      for (const w of wait) if (w.f === old) wait.delete(w);
      live.delete(old); out = out.filter(g => g !== old);
    }
    known.set(key, f); wait.add({ f, d, need, i: f.e });
  }
  /** Чи пройшла ціна від останньої вершини частину шляху назад. Нова вершина вище — фігури вже нема. */
  function ripe(w, t) {
    const { x, v } = M[w.d];
    for (; w.i < t; w.i++) {
      if (x[w.i + 1] > x[w.f.e] + WICK * R[w.i + 1] || w.i + 1 > w.f.until) return wait.delete(w);
      if (v[w.i + 1] <= w.need) { wait.delete(w); return add(w.f, t); }
    }
  }
  /** Звідки ціна прийшла до вершини a: остання свічка за рівнем neck, якщо після неї не було вершини, вищої за cap. −1 — прийшла не звідти. */
  function from({ x, v }, a, neck, cap, far) {
    for (let j = a - 1; j >= Math.max(0, a - far); j--) { if (v[j] < neck) return j; if (x[j] > cap) return -1; }
    return -1;
  }
  /** Розворот: вершини tops, западини dips між ними, лінія шиї neck; roof — ціна, за якою вершини вже нема. Усе в дзеркалі d. */
  function turned(d, kind, tops, dips, neck, roof, size, first, fit) {
    const e = tops.at(-1), pts = [{ i: first, d: -d, soft: true }];
    tops.forEach((i, q) => { pts.push({ i, d }); if (q < dips.length) pts.push({ i: dips[q], d: -d }); });
    const N = real(d, neck), T = real(d, flat(tops[0], roof));
    return { kind, way: -d, one: true, s: first, e, pts, size, fit, thin: 0, until: e + Math.round(1.2 * (e - tops[0])), ...(d > 0 ? { top: T, low: N } : { top: N, low: T }) };
  }
  function peaks(d, side, k, i) {
    const m = M[d], { x, v } = m, X = x[i], best = {}; // з одного виду лишаємо найкращу
    const keep = (f, need) => { if (!(best[f.kind]?.f.fit >= f.fit)) best[f.kind] = { f, need }; };
    let high = -Infinity, vi = i; // найвища вершина й найнижча свічка між a та i
    for (let q = side.length - 1; q >= 0; q--) {
      const a = side[q], A = x[a], len = i - a, roof = Math.max(X, A), least = Math.max(8, 2 * k);
      vi = lowOf(v, a, vi);
      const neck = v[vi], h = Math.min(X, A) - neck, near = Math.abs(X - A) / h;
      if (len >= least && high <= roof + WICK * R[i] && h >= TALL * R[i] && near <= 0.15 && vi - a >= 0.2 * len && i - vi >= 0.2 * len) {
        const j = from(m, a, neck, roof + 0.1 * h, 2 * len + 10);
        if (j >= 0) keep(turned(d, d > 0 ? 'doubleTop' : 'doubleLow', [a, i], [vi], flat(vi, neck), roof, roof - neck, j, 0.45 * (1 - near / 0.15) + 0.25 * (1 - Math.abs(0.5 - (vi - a) / len) / 0.3) + 0.3 * bulk(h / R[i])), X - 0.4 * (X - neck));
        for (let r = q - 1; r >= 0; r--) { // третя вершина на тій самій висоті, а западини різні: з однаковими це прямокутник
          const b = side[r], B = x[b];
          if (B > roof + 0.15 * h) break;
          if (a - b < least || Math.abs(B - (X + A) / 2) > 0.15 * h) continue;
          const w = lowOf(v, b, a), low = Math.min(neck, v[w]), all = Math.max(roof, B), H = all - low, gap = Math.abs(v[w] - neck) / H, side3 = Math.abs(Math.log(len / (a - b))), j3 = from(m, b, low, all + 0.1 * h, 2 * (i - b) + 10);
          if (j3 >= 0 && gap > 0.2 && gap < 0.6 && side3 < 1.1) keep(turned(d, d > 0 ? 'tripleTop' : 'tripleLow', [b, a, i], [w, vi], flat(vi, low), all, H, j3, 0.45 * (1 - part((all - Math.min(X, A, B)) / H, 0, 0.25)) + 0.25 * (1 - side3 / 1.1) + 0.3 * bulk(H / R[i])), X - 0.4 * (X - low));
          break;
        }
      }
      if (high > roof) { // між ними вища вершина — голова
        const b = topOf(x, a, i), v1 = lowOf(v, a, b), v2 = lowOf(v, b, i), neck2 = { a: v1, b: v2, p: v[v1], m: (v[v2] - v[v1]) / (v2 - v1 || 1) }, N = j => priceAt(neck2, j), H = x[b] - N(b), s1 = A - N(a), s2 = X - N(i), uneven = Math.abs(X - A) / H, tilt = Math.abs(v[v1] - v[v2]) / H, slow = Math.abs(Math.log((b - a) / (i - b)));
        if (v2 > v1 && b - a >= 2 * k && i - b >= 2 * k && H >= TALL * R[i] && x[b] - roof >= 0.2 * H && Math.min(s1, s2) >= 0.3 * H && uneven <= 0.3 && tilt <= 0.35 && slow < 0.92 && topOf(x, a, v1) === a && topOf(x, v2, i) === i) {
          const j = from(m, a, N(a), x[b], 2 * len + 10);
          if (j >= 0) keep(turned(d, d > 0 ? 'headTop' : 'headLow', [a, b, i], [v1, v2], neck2, X, H, j, 0.3 * (1 - uneven / 0.3) + 0.2 * (1 - tilt / 0.35) + 0.25 * (1 - slow / 0.92) + 0.25 * bulk(H / R[i])), X - 0.4 * s2);
        }
      }
      high = Math.max(high, A);
    }
    for (const { f, need } of Object.values(best)) propose(f, d, need);
  }
  /** Чашка: край, кругле дно, другий край на тій самій висоті; далі ручка — неглибокий відкат від нього. У дзеркалі d край — вершина. */
  function cup(d, side, i) {
    const { x, v, c } = M[d], X = x[i];
    let best = null, vi = i;
    for (let q = side.length - 1; q >= 0; q--) {
      const a = side[q], A = x[a], len = i - a;
      vi = lowOf(v, a, vi);
      const deep = Math.min(X, A) - v[vi], near = Math.abs(X - A) / deep, mid = (vi - a) / len;
      if (len >= 30 && deep >= 5 * R[i] && near <= 0.15 && mid > 0.25 && mid < 0.75) {
        const half = v[vi] + deep / 2, rim = Math.max(X, A);
        let under = 0;
        for (let j = a; j <= i; j++) if (c[j] < half) under++;
        const round = under / len, fit = 0.3 * part(round, 0.58, 0.8) + 0.25 * (1 - near / 0.15) + 0.2 * (1 - Math.abs(mid - 0.5) / 0.25) + 0.25 * bulk(deep / R[i]);
        if (round >= 0.58 && v[lowOf(v, Math.max(0, a - len), a)] <= A - 0.5 * deep && !(best?.fit >= fit)) {
          const T = real(d, flat(a, rim)), L = real(d, flat(a, rim - 0.5 * deep)); // ручка глибша за половину чашки — вже не ручка
          best = { kind: d > 0 ? 'cup' : 'cupLow', way: d, one: true, s: a, e: i, pts: [{ i: a, d }, { i: vi, d: -d }, { i, d }], size: rim - v[vi], fit, thin: 0, grip: i, until: i + Math.round(0.6 * len), need: X - 0.1 * deep, ...(d > 0 ? { top: T, low: L } : { top: L, low: T }) };
        }
      }
      if (A > X + WICK * R[i]) break; // край, вищий за правий, закриває все, що лівіше
    }
    if (best) propose(best, d, best.need);
  }

  // ------------------------------------------------ прапор і вимпел

  const flags = { 1: null, '-1': null };
  /** Межі паузи a…b після руху вгору (у дзеркалі d): горизонтальні, проти руху або такі, що сходяться. null — пауза йде далі за рухом. */
  function rest({ x, v }, a, b) {
    const m = b - a + 1, hi = x[topOf(x, a, b)], lo = v[lowOf(v, a, b)], D = hi - lo;
    let sx = 0, sy = 0, xx = 0, xy = 0;
    for (let i = 0; i < m; i++) { const y = (x[a + i] + v[a + i]) / 2; sx += i; sy += y; xx += i * i; xy += i * y; }
    const tilt = (m * xy - sx * sy) / (m * xx - sx * sx), drift = tilt * (m - 1), h = a + (m >> 1) - 1;
    if (drift > 0.5 * D) return null;
    const i1 = topOf(x, a, h), i2 = lowOf(v, a, h);
    if (m >= 6 && x[topOf(x, h + 1, b)] - v[lowOf(v, h + 1, b)] <= 0.62 * (x[i1] - v[i2])) { // друга половина помітно вужча
      let mu = -Infinity, ml = Infinity;
      for (let j = i1 + 1; j <= b; j++) mu = Math.max(mu, (x[j] - x[i1]) / (j - i1));
      for (let j = i2 + 1; j <= b; j++) ml = Math.min(ml, (v[j] - v[i2]) / (j - i2));
      if (mu < 0 && ml > 0) return { pen: true, top: { a: i1, b, p: x[i1], m: mu }, low: { a: i2, b, p: v[i2], m: ml }, hi, lo };
    }
    if (drift < -0.35 * D) {
      let up = -Infinity, dn = Infinity;
      for (let j = a; j <= b; j++) { up = Math.max(up, x[j] - tilt * (j - a)); dn = Math.min(dn, v[j] - tilt * (j - a)); }
      return { top: { a, b, p: up, m: tilt }, low: { a, b, p: dn, m: tilt }, hi, lo };
    }
    return { top: { ...flat(a, hi), b }, low: { ...flat(a, lo), b }, hi, lo };
  }
  /** Прапор, що закінчується на свічці t: найдовша пауза, перед якою був різкий рух. */
  function flag(m, t) {
    const { x, v, c } = m, base = lowOf(v, Math.max(0, t - REST[1] - POLE + 1), t); // нижче древко не почнеться
    let best = null, hi = -Infinity, lo = Infinity;
    for (let a = t; a > t - REST[1] && a > POLE; a--) {
      hi = Math.max(hi, x[a]); lo = Math.min(lo, v[a]);
      if (hi - lo > 0.45 * (hi - v[base])) break; // далі пауза лише ширшає
      if (t - a + 1 < REST[0] || c[a - 1] < lo) continue;
      let q = a - 1, run = c[a - 1], drop = 0; // ведемо древко назад, доки рух лишається рухом
      for (let j = a - 1; j >= a - POLE && drop <= 0.33 * (hi - v[q]); j--) { if (v[j] < v[q]) q = j; run = Math.min(run, c[j]); drop = Math.max(drop, c[j] - run); }
      const P = hi - v[q], len = a - q;
      if (P < 4 * R[q] || hi - lo > 0.45 * P || P / len < 0.4 * R[q] || Math.max(x[a - 1], x[a]) < hi - 0.45 * (hi - lo)) continue;
      const r = rest(m, a, t);
      if (r) best = { r, a, q };
    }
    return best;
  }
  function put(f, r, d) {
    const T = real(d, r.top), L = real(d, r.low), P = r.hi - f.foot, e = r.top.b;
    Object.assign(f, {
      kind: (r.pen ? 'pennant' : 'flag') + (d > 0 ? 'Up' : 'Down'), e, until: e + REST[1], size: P, fit: 0.35 * (1 - part((r.hi - r.lo) / P, 0.12, 0.5)) + 0.3 * part(P / (f.s - f.pts[0].i) / R[f.pts[0].i], 0.4, 2) + 0.35 * part(Math.log(P / R[f.pts[0].i]), Math.log(4), Math.log(20)),
      ...(d > 0 ? { top: T, low: L } : { top: L, low: T }),
    });
  }
  function flagged(d, t) {
    const m = M[d], f = flags[d];
    if (f?.state === 'open') { // пауза триває: межі ведемо далі
      const r = rest(m, f.s, t);
      if (!r || r.hi - r.lo > 0.5 * (r.hi - f.foot) || t - f.s >= REST[1]) end(f, t, 'late'); else put(f, r, d);
      return;
    }
    const g = flag(m, t);
    if (!g || (f && f.pts[0].i === g.q && f.state !== 'late')) return; // одне древко — один прапор
    const next = flags[d] = { way: d, one: true, s: g.a, thin: 0, foot: m.v[g.q], pts: [{ i: g.q, d: -d }] };
    put(next, g.r, d); add(next, t);
  }

  // ------------------------------------------------ свічка за свічкою

  for (let t = 0; t < n; t++) {
    for (const f of [...live]) step(f, t);
    TURN.forEach((k, z) => {
      const i = t - k, fresh = [1, -1].filter(d => {
        const { x } = M[d], own = lines[z][d];
        for (let q = own.length; q--;) if (over(own[q], M[d], t) || t - own[q].a > 1.5 * LONG * k) own.splice(q, 1);
        if (i < k) return false;
        for (let j = i - k; j <= t; j++) if (j < i ? x[j] >= x[i] : x[j] > x[i]) return false;
        return true;
      });
      for (const d of fresh) {
        const side = turns[z][d];
        while (side.length && i - side[0] > LONG * k) side.shift();
        touch(lines[z][d], side, M[d], k, i, t); peaks(d, side, k, i);
        if (k > TURN[0]) cup(d, side, i);
        side.push(i);
      }
      if (fresh.length) pair(lines[z], k, i, t);
    });
    for (const w of [...wait]) ripe(w, t);
    flagged(1, t); flagged(-1, t);
  }
  return out;
}

// Чіткість fit у різних видів має різний розкид, тож оцінка — місце серед фігур того самого виду: у скількох зі ста форма гірша.
// Межі — 20, 40, 60, 80 і 95 зі ста: 20 монет, 4 години й день, 2019–2026.
const RANK = {
  lines: [0.5, 0.54, 0.58, 0.62, 0.68], channel: [0.47, 0.51, 0.55, 0.6, 0.66], rectangle: [0.47, 0.49, 0.52, 0.56, 0.62], flag: [0.17, 0.24, 0.31, 0.42, 0.6], pennant: [0.21, 0.3, 0.39, 0.52, 0.7],
  double: [0.32, 0.42, 0.52, 0.62, 0.74], triple: [0.4, 0.47, 0.55, 0.63, 0.75], head: [0.42, 0.51, 0.59, 0.68, 0.79], cup: [0.4, 0.48, 0.56, 0.65, 0.77],
};
/** Оцінка форми, 0…100. Це не ймовірність: до цілі чіткі фігури доходять не частіше за нечіткі. */
export function grade(f) {
  const at = [0, ...RANK[f.kind.replace(/(Top|Low|Up|Down)$/, '')] ?? RANK.lines, 1], to = [0, 20, 40, 60, 80, 95, 100], i = Math.max(1, at.findIndex(x => x >= f.fit));
  return Math.round(to[i - 1] + (to[i] - to[i - 1]) * (f.fit - at[i - 1]) / (at[i] - at[i - 1]));
}
/** Ті, що ще діють: складаються або пробиті й не дійшли ні до цілі, ні до зламу. */
export const liveFigures = all => all.filter(f => f.state === 'open' || f.state === 'out');
/**
 * До most найчіткіших із list. Два описи того самого руху разом не показуємо, меншу фігуру всередині значно більшої — так.
 * loose — для списку: там лишаються й різні погляди на той самий рух, а зникають тільки повтори того самого виду.
 */
export function pickFigures(list, now, most, loose) {
  const out = [], span = f => [f.s, f.at ?? now];
  for (const f of [...list].sort((p, q) => grade(q) - grade(p))) {
    const [a, b] = span(f);
    if (out.length < most && !out.some(g => { const [c, d] = span(g), both = Math.min(b, d) - Math.max(a, c), [small, large] = [b - a, d - c].sort((x, y) => x - y); return both > (loose ? 0.6 : 0.4) * small && small > 0.35 * large && (!loose || f.kind === g.kind); })) out.push(f);
  }
  return out;
}
