// Години відкриття ринків: за місцевим часом біржі, тож літній час враховано; вихідні й свята пропускаються.
import { tr } from './i18n.js';

const DAY = 864e5;
export const MARKETS = [
  { id: 'Asia/Tokyo', name: tr('Токіо'), h: 9, m: 0, off: tokyo },
  { id: 'Europe/London', name: tr('Лондон'), h: 8, m: 0, off: london },
  { id: 'America/New_York', name: tr('Нью-Йорк'), h: 9, m: 30, off: newYork },
];

const D = (y, m, d) => Date.UTC(y, m - 1, d);
const dow = t => new Date(t).getUTCDay();
/** n-й день тижня w у місяці; n = 0 — останній. */
const nth = (y, m, w, n) => { const a = n ? D(y, m, 1) : D(y, m + 1, 1) - 7 * DAY; return a + (((w - dow(a) + 7) % 7) + (n ? n - 1 : 0) * 7) * DAY; };
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), k = h + l - 7 * m + 114;
  return D(y, Math.floor(k / 31), (k % 31) + 1);
}
const workdays = (t, n) => { const o = []; for (; o.length < n; t += DAY) if (dow(t) % 6) o.push(t); return o; };

function newYork(y) {
  const near = t => t + (dow(t) === 6 ? -DAY : dow(t) === 0 ? DAY : 0), ny = D(y, 1, 1);
  return [dow(ny) === 6 ? ny : near(ny), nth(y, 1, 1, 3), nth(y, 2, 1, 3), easter(y) - 2 * DAY, nth(y, 5, 1, 0), y > 2021 && near(D(y, 6, 19)), near(D(y, 7, 4)), nth(y, 9, 1, 1), nth(y, 11, 4, 4), near(D(y, 12, 25))];
}
function london(y) {
  return [...workdays(D(y, 1, 1), 1), easter(y) - 2 * DAY, easter(y) + DAY, nth(y, 5, 1, 1), nth(y, 5, 1, 0), nth(y, 8, 1, 0), ...workdays(D(y, 12, 25), 2)];
}
function tokyo(y) {
  const eq = b => Math.floor(b + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  const days = new Set([D(y, 1, 1), nth(y, 1, 1, 2), D(y, 2, 11), D(y, 2, 23), D(y, 3, eq(20.8431)), D(y, 4, 29), D(y, 5, 3), D(y, 5, 4), D(y, 5, 5), nth(y, 7, 1, 3), D(y, 8, 11), nth(y, 9, 1, 3), D(y, 9, eq(23.2488)), nth(y, 10, 1, 2), D(y, 11, 3), D(y, 11, 23)]);
  for (const t of [...days]) if (dow(t) === 0) { let k = t; while (days.has(k)) k += DAY; days.add(k); } // неділя переноситься
  for (const t of [...days]) if (days.has(t + 2 * DAY)) days.add(t + DAY); // день між двома святами — теж вихідний
  return [...days, D(y, 1, 2), D(y, 1, 3), D(y, 12, 31)];
}

const fmts = new Map();
/** Зсув поясу від UTC у мілісекундах на цей момент. */
export function offset(tz, t) {
  if (!fmts.has(tz)) fmts.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  const p = Object.fromEntries(fmts.get(tz).formatToParts(t).map(x => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
}
const offs = new Map(), seen = new Map();
/** Момент відкриття в календарний день `day` (00:00 UTC цієї дати) або null, якщо ринок закритий. */
export function opening(mk, day) {
  const key = mk.id + day;
  if (!seen.has(key)) {
    const y = new Date(day).getUTCFullYear(), k = mk.id + y;
    if (!offs.has(k)) offs.set(k, new Set(mk.off(y)));
    const wall = day + (mk.h * 60 + mk.m) * 6e4;
    seen.set(key, dow(day) % 6 === 0 || offs.get(k).has(day) ? null : wall - offset(mk.id, wall));
  }
  return seen.get(key);
}
export function opens(from, to) {
  const out = [];
  for (let d = Math.floor(from / DAY) * DAY - DAY; d <= to + DAY; d += DAY)
    for (const mk of MARKETS) { const t = opening(mk, d); if (t !== null && t >= from && t <= to) out.push({ t, mk }); }
  return out;
}
export function nextOpen(mk, now) {
  for (let d = Math.floor(now / DAY) * DAY - DAY; ; d += DAY) { const t = opening(mk, d); if (t > now) return t; }
}
