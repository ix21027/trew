// Діапазони за Вайкофом: кульмінація на великому обсязі → відскок → тихіший повторний тест. Рахунок іде свічка за свічкою й уперед не дивиться.
// Напряму виходу діапазон не каже: це карта — де ціна зараз, що скасує ідею і скільки до протилежної межі.
import { usual, mirror } from './figure.js';

const PAST = 60; // за скількома свічками до неї кульмінація — новий край
const FALL = 10, TALL = 3; // у звичайних розмахах до кульмінації: найменший рух до неї й найменша висота діапазону
const LOUD = 3, QUIET = 0.6; // у скільки разів обсяг кульмінації більший за звичайний; яка його частка — вже тихий тест
const SPAN = 7, FAR = [30, 60], AGE = 10; // скільки свічок триває кульмінація; де від неї щонайдалі відскок і тест; молодший за AGE діапазон ще не діапазон
const TEST = 0.6, TURN = 0.25; // яку частину висоти має пройти назад тест і на яку відійти від нього ціна, щоб його було видно
const SHUT = 0.15, SLACK = 0.35; // у розмахах: на скільки далі за межею має закритись свічка, щоб це був вихід; на скільки тест може зайти за край кульмінації
const BACK = 10, DEEP = 0.6; // прокол: за скільки свічок ціна має вернутись і на яку частину висоти може зайти
const LIFE = 12; // скільки власних довжин живе діапазон

/**
 * Діапазони закритих свічок bars[0…shut), у порядку появи. Кожен:
 * d — де кульмінація: −1 — знизу, після падіння, 1 — згори, після росту; s, ar, st — свічки кульмінації, відскоку й тесту; low і high — межі;
 * born — свічка, з якої його видно; goal — ціль за межею навпроти кульмінації: ще стільки ж відсотків, на скільки низ нижчий за верх. Угору це рівно висота діапазону;
 * phase: 'B' — ціна між межами, 'C' — проколола край кульмінації, вернулась, а до другої межі ще не дійшла, 'D' — закрилась за другою межею й тримається там;
 * pin — свічка останнього проколу, з якого ціна вернулась, а поки діє фаза C — найдальшого; away — ціна зараз за краєм кульмінації: вернеться — буде прокол, ні — діапазон зламано; at — свічка виходу, лише у фазі D;
 * state: 'open' — діє, 'done' — дійшла до goal або не верталась PAST свічок, 'bad' — зламано, 'late' — вийшов час; end — де скінчився.
 */
export function findRanges(bars, shut) {
  // рахуємо в логарифмах: коли ціна впала вдвічі, той самий рух у відсотках удвічі менший у цінах
  const logs = [], sum = new Float64Array(shut + 1), all = [];
  for (let i = 0; i < shut; i++) {
    const { open, high, low, close, volume } = bars[i];
    if (!(low > 0)) return [];
    logs.push({ open: Math.log(open), high: Math.log(high), low: Math.log(low), close: Math.log(close) }); sum[i + 1] = sum[i] + (volume || 0);
  }
  const R = usual(logs, shut), mean = (a, b) => (sum[b + 1] - sum[a]) / (b - a + 1);
  for (const d of [-1, 1]) {
    const m = mirror(logs, shut, d), found = []; // край кульмінації завжди зверху
    for (let i = PAST + 3; i < shut; i++) { const f = climax(m, i) && settle(m, d, i); if (f) found.push(f); }
    let next = 0; // з якої свічки може початись наступний: поки діє один, нового з того самого боку нема
    for (const f of found.sort((p, q) => p.born - q.born)) if (f.from >= next) { next = live(m, f); all.push(f); } // перший, який стало видно, а не перший за кульмінацією: намальоване не переставляється
  }
  return all.sort((p, q) => p.born - q.born);

  /** Чи закінчився на свічці i великий рух на великому обсязі. */
  function climax({ x, v }, i) {
    let from = Infinity;
    for (let j = i - PAST; j < i; j++) { if (x[j] >= x[i]) return false; from = Math.min(from, v[j]); }
    const usualVolume = mean(i - PAST - 2, i - 3);
    return x[i] - from >= FALL * R[i - 6] && usualVolume > 0 && mean(i - 1, i) >= LOUD * usualVolume;
  }
  /** Відскок і тест після кульмінації на свічці i. null — діапазону не вийшло. */
  function settle({ x, v, c }, d, i) {
    const r = R[i - 6];
    let s = i, e = i, loud = mean(i - 1, i), ar = 0, A = Infinity, st = 0, T = -Infinity; // e — свічка самого краю: тест міг зайти трохи далі за кульмінацію
    for (let t = i + 1; t < shut; t++) {
      if (x[t] > x[e]) {
        if (t - i <= SPAN) { s = e = t; loud = Math.max(loud, mean(t - 1, t)); A = Infinity; T = -Infinity; continue; } // кульмінація ще триває
        if (x[t] > x[s] + SLACK * r) return null;
        e = t;
      }
      const X = x[e];
      if (v[t] < A && !(T >= A + TEST * (X - A))) { A = v[t]; ar = t; T = -Infinity; if (ar - s > FAR[0]) return null; } else if (x[t] > T) { T = x[t]; st = t; }
      if (!(T >= A + TEST * (X - A)) || X - A < TALL * r) { if (t - s > FAR[1]) return null; continue; }
      if (c[t] < A - SHUT * r) return null; // вийшла раніше, ніж діапазон стало видно
      if (t - s < AGE || t === st || c[t] > T - TURN * (X - A)) continue;
      if (mean(st - 1, st) > QUIET * loud) { T = -Infinity; continue; } // гучний тест — ще не тест, чекаємо наступного
      const low = d > 0 ? bars[ar].low : bars[e].low, high = d > 0 ? bars[e].high : bars[ar].high;
      return { d, from: i, s, ar, st, born: t, r, low, high, goal: d > 0 ? low * low / high : 2 * high - low, phase: 'B', state: 'open', end: shut - 1 };
    }
    return null;
  }
  /** Доля діапазону f після появи. Повертає свічку, з якої може початись наступний. */
  function live({ x, v, c }, f) {
    const { d, low, high, goal } = f, X = d * Math.log(d > 0 ? high : low), A = d * Math.log(d > 0 ? low : high), G = d * Math.log(goal), eps = SHUT * f.r, until = f.born + LIFE * (f.born - f.s);
    let over = 0, top = 0, out = 0; // з якої свічки ціна за краєм кульмінації, де була найдалі і з якої закрилась за другою межею
    for (let t = f.born + 1; t < shut; t++) {
      if (out && c[t] > A) { out = 0; f.at = undefined; f.phase = 'B'; } // вихід був хибний
      if (over || x[t] > X + eps) {
        if (!over) over = top = t; else if (x[t] > x[top]) top = t;
        const back = c[t] < X;
        if (x[top] > X + DEEP * (X - A) || (!back && t - over >= BACK)) { f.away = true; f.state = 'bad'; f.end = t; return over; } // рух, що зламав діапазон, сам може бути кульмінацією
        if (back) { if (f.phase !== 'C' || x[top] > x[f.pin]) f.pin = top; f.phase = 'C'; over = 0; }
        f.away = !back;
      }
      if (f.phase === 'C' && v[t] <= A) f.phase = 'B'; // прокол своє відпрацював: ціна дійшла до другої межі
      if (c[t] < A - eps) { f.at = out ||= t; f.phase = 'D'; }
      if (out && (v[t] <= G || t - out >= PAST)) f.state = 'done'; else if (t > until) f.state = 'late'; else continue;
      f.end = t; return t + 1;
    }
    return shut;
  }
}
/** Той, про який зараз ідеться: спершу той, з якого ціна ще не вийшла, а з двох — з пізнішою кульмінацією. */
export const rangeNow = all => all.filter(f => f.state === 'open').sort((p, q) => (p.phase === 'D') - (q.phase === 'D') || q.s - p.s)[0];
