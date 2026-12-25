// Відкритий інтерес і фандинг по свічках: записи бірж тягнуться лише для того, що на екрані, і оновлюються, поки сторінку видно.
import { fetchOi, fetchFunding, fetchOiNow, oiStep, oiFloor, barEnd } from './data.js';

const KEEP = 12, POLL = 30e3, AGAIN = 60e3; // скільки рядів пам’ятаємо; як часто питаємо теперішнє; пауза, коли нового запису біржа ще не дала
const mem = new Map(); // ключ → { rows: [[час, число]…], more, job, wait, bad }
let ping = () => {};
/** f(id) — коли для символу прийшли нові записи. */
export const onInterest = f => { ping = f; };

function row(key) {
  const m = mem.get(key) ?? { rows: [], more: true, job: null, wait: 0, bad: 0 };
  mem.delete(key); mem.set(key, m); // найдавніше потрібний — перший у черзі на викидання
  if (mem.size > KEEP) { const old = [...mem].find(([, x]) => !x.job)?.[0]; if (old && old !== key) mem.delete(old); }
  return m;
}
const lastOf = m => m.rows.at(-1)?.[0] ?? -Infinity;
const fail = m => { m.wait = Date.now() + Math.min(AGAIN, 2e3 * 2 ** m.bad++); }; // 2, 4, 8 … 60 с
/** Дотягнути ряд: найсвіжіше — коли настав час due, старіше — доки не вкриє from. page(end) → записи не пізніші за end. */
function pull(m, id, page, from, due) {
  const now = Date.now(), older = () => m.more && m.rows.length && m.rows[0][0] > from;
  if (m.job || now < m.wait || !(now >= due || older())) return;
  m.job = (async () => {
    if (now >= due) {
      const got = await page(null), last = lastOf(m);
      m.seen = true;
      if (!(got.at(-1)?.[0] > last)) m.wait = Date.now() + AGAIN;
      else if (got[0][0] > last) { m.rows = got; m.more = true; } // перерва довша за одну відповідь: щоб не лишилось дірки, починаємо заново
      else m.rows = [...m.rows.filter(x => x[0] < got[0][0]), ...got];
      ping(id);
    }
    while (older()) {
      const first = m.rows[0][0], got = (await page(first - 1)).filter(x => x[0] < first);
      m.more = got.length > 0; m.rows = [...got, ...m.rows];
      ping(id);
    }
    m.bad = 0;
  })().catch(() => { fail(m); ping(id); }).finally(() => { m.job = null; });
}
/** Теперішнє: інтерес — ще один запис у ряд, ставка найближчої виплати і її час. */
const ask = async (m, id) => {
  const x = await fetchOiNow(id), t = Date.now();
  if (t - lastOf(m) < 6e4) m.rows.pop(); // досить одного запису на хвилину
  if (x.next > m.next) m.paid = m.next; // час виплати минув: її ставку ще треба забрати
  Object.assign(m, { rows: [...m.rows.slice(-720), [t, x.oi]], rate: x.rate, next: x.next, wait: t + POLL, bad: 0 });
};
/** Дотягнути записи для свічок від часу from. Викликати можна на кожен кадр: у мережу йде, лише коли бракує. */
export function seek(id, tf, from) {
  const step = oiStep(id, tf);
  if (!step || document.hidden) return;
  const oi = row(`${id}|${step.id}`), pay = row(id + '|f'), live = row(id + '|now');
  pull(oi, id, end => fetchOi(id, step, { end }), Math.max(from, oiFloor(id) + step.ms), lastOf(oi) + step.ms);
  pull(pay, id, end => fetchFunding(id, { end }), from, live.paid > lastOf(pay) ? 0 : live.next ?? lastOf(pay) + 288e5);
  if (!live.job && Date.now() >= live.wait) { const first = !live.rows.length; live.job = ask(live, id).catch(() => fail(live)).finally(() => { live.job = null; if (first) ping(id); }); }
}
/** Що вже є: oi, pay — записи [час, число], more — чи є старіші виплати, rate — ставка найближчої. null — біржа історії не дає. */
export function interest(id, tf) {
  const step = oiStep(id, tf);
  if (!step) return null;
  const oi = row(`${id}|${step.id}`), pay = row(id + '|f'), live = row(id + '|now'), last = lastOf(oi);
  return { oi: [...oi.rows, ...live.rows.filter(x => x[0] > last)], pay: pay.rows, more: pay.more, rate: live.rate, wait: !oi.seen && !oi.bad, bad: !oi.rows.length && !live.rows.length };
}
/** По свічках: v — інтерес на закритті (останній запис до кінця свічки), f — середня ставка виплат усередині свічки, а без них — остання виплата. */
export function perBar(bars, tf, { oi, pay, more }) {
  let i = 0, j = 0;
  return bars.map(({ timestamp: t }) => {
    const end = barEnd(t, tf), o = {};
    while (i < oi.length && oi[i][0] <= end) i++;
    if (i) o.v = oi[i - 1][1];
    let s = 0, n = 0;
    for (; j < pay.length && pay[j][0] <= end; j++) if (pay[j][0] > t) { s += pay[j][1]; n++; }
    if (j && !(more && t < pay[0][0])) o.f = n ? s / n : pay[j - 1][1]; // свічка, частини виплат якої ще нема, почекає
    return o;
  });
}
