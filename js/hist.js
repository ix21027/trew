// Свічки символу окремо від графіка: лінії й сітки з інших таймфреймів ті самі, хоч який відкрито і куди прогорнуто.
import { fetchBars, barEnd, tfOf } from './data.js';

const KEEP = 24, AGAIN = 15e3; // скільки рядів пам’ятаємо; найдовша пауза, коли біржа не відповіла або нової свічки ще не дала
const STALE = 60e3; // стільки без ціни (інший символ, сон телефона) — і свічку, що триває, беремо заново: її край міг відійти далеко
const mem = new Map(); // 'символ|таймфрейм' → { id, tf, bars, shut, more, job, at, wait, bad }
let ping = () => {};
/** f(id) — коли для символу прийшли нові свічки. */
export const onHistory = f => { ping = f; };

const over = (m, now) => !m.bars.length || barEnd(m.bars.at(-1).timestamp, m.tf) <= now; // нової свічки ще нема
/**
 * Ряд, у якому bars[0…shut) — закриті свічки, а далі та, що триває. want — скільки свічок треба, Infinity — вся історія.
 * Викликати можна на кожен тик: у мережу йде, лише коли ряд застарів або історії ще бракує. ready — ряд уже повний.
 */
export function history(id, tfId, want = 1000) {
  const key = id + '|' + tfId, now = Date.now();
  let m = mem.get(key);
  if (!m) m = { id, tf: tfOf(tfId), bars: [], shut: 0, more: true, job: null, at: 0, wait: 0, bad: 0 };
  mem.delete(key); mem.set(key, m); // найдавніше потрібний — перший у черзі на викидання
  if (mem.size > KEEP) { const old = [...mem].find(([, x]) => !x.job)?.[0]; if (old && old !== key) mem.delete(old); }
  const short = m.more && m.bars.length < want;
  if (!m.job && now >= m.wait && (short || over(m, now) || now - m.at > STALE)) m.job = pull(m, want).finally(() => { m.job = null; ping(id); });
  m.shut = m.bars.length - (over(m, now) ? 0 : 1);
  m.ready = !!m.bars.length && !short;
  return m;
}
async function pull(m, want) {
  try {
    const last = m.bars.at(-1), at = Date.now();
    if (over(m, at) || at - m.at > STALE) {
      const need = last ? Math.ceil((at - last.timestamp) / m.tf.ms) + 2 : 1000, r = await fetchBars(m.id, m.tf, { limit: Math.min(1000, Math.max(3, need)), aside: true }), from = r.bars[0]?.timestamp;
      if (last && !(from > last.timestamp)) {
        const same = r.bars.find(k => k.timestamp === last.timestamp);
        if (same) { same.high = Math.max(same.high, last.high); same.low = Math.min(same.low, last.low); } // поки йшла відповідь, ціна могла сходити далі
        m.bars = [...m.bars.filter(k => !(k.timestamp >= from)), ...r.bars];
      } else { m.bars = r.bars; m.more = r.more; } // перерва довша за одну відповідь біржі: щоб не лишилось дірки, починаємо заново
      m.at = Date.now();
    }
    while (m.more && m.bars.length && m.bars.length < want) {
      const first = m.bars[0].timestamp, r = await fetchBars(m.id, m.tf, { end: first, aside: true }), older = r.bars.filter(k => k.timestamp < first);
      m.more = r.more && older.length > 0;
      m.bars = [...older, ...m.bars];
    }
    m.bad = 0;
    if (over(m, Date.now())) m.wait = Date.now() + AGAIN;
  } catch { m.wait = Date.now() + Math.min(AGAIN, 2e3 * 2 ** m.bad++); } // 2, 4, 8, 15 с
}
/** Свічка, що триває, рухається разом із графіком: b — його остання свічка на таймфреймі tf. */
export function feed(id, b, tf) {
  const now = Date.now();
  for (const m of mem.values()) {
    if (m.id !== id || over(m, now) || now - m.at > STALE) continue; // після перерви спершу свіжа свічка з біржі: інакше не дізнались би, що пропустили
    const k = m.bars.at(-1), all = tf.ms <= m.tf.ms && b.timestamp >= k.timestamp; // край меншої свічки — це й край більшої
    k.high = Math.max(k.high, all ? b.high : b.close); k.low = Math.min(k.low, all ? b.low : b.close); k.close = b.close; m.at = now;
  }
}
