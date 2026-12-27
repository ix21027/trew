// Геометрія інструментів: з точок (px) робить фігури для графіка.
import { tr } from './i18n.js';

import { profile } from './profile.js';

const K = window.klinecharts;
export const COARSE = matchMedia('(pointer:coarse)').matches;
const TOL = COARSE ? 12 : 5;
const FONT = '-apple-system, system-ui, Roboto, Arial, sans-serif';

export const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
const segDist = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};

// Невидима фігура, що розширює зону дотику навколо ліній (у бібліотеці лише 2 px).
K.registerFigure({
  name: 'hit',
  draw() {},
  checkEventOn: (p, { segs }) => segs.some(([a, b]) => segDist(p, a, b) <= TOL),
});
K.registerFigure({
  name: 'ell',
  draw(ctx, { x, y, rx, ry }, s) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(); }
    ctx.lineWidth = s.size; ctx.strokeStyle = s.color; ctx.setLineDash(s.dash); ctx.stroke(); ctx.setLineDash([]);
  },
  checkEventOn: (p, { x, y, rx, ry }, s) => {
    const d = Math.hypot((p.x - x) / Math.max(rx, 1), (p.y - y) / Math.max(ry, 1));
    return s.fill ? d <= 1 + TOL / Math.max(rx, ry, 1) : Math.abs(d - 1) * Math.min(rx, ry) <= TOL;
  },
});

// Напис уздовж лінії: повернутий разом із нею; на самій лінії лежить на плашці кольору тла.
const CAP = 13;
K.registerFigure({
  name: 'cap',
  draw(ctx, { x, y, angle, text, align, dy }, s) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.font = `${CAP}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = dy < 0 ? 'bottom' : dy > 0 ? 'top' : 'middle';
    if (!dy) { const w = ctx.measureText(text).width + 8; ctx.fillStyle = s.bg; ctx.fillRect(align === 'left' ? -4 : align === 'right' ? 4 - w : -w / 2, -CAP * 0.7, w, CAP * 1.4); }
    ctx.fillStyle = s.color; ctx.fillText(text, 0, dy);
    ctx.restore();
  },
  checkEventOn: (p, { x, y, angle, text, align, dy }) => {
    const c = Math.cos(angle), n = Math.sin(angle), u = (p.x - x) * c + (p.y - y) * n, v = (p.y - y) * c - (p.x - x) * n, w = text.length * CAP * 0.6, l = align === 'left' ? 0 : align === 'right' ? -w : -w / 2;
    return u >= l && u <= l + w && Math.abs(v - Math.sign(dy) * CAP * 0.8) <= CAP;
  },
});

export const DASH = [[], [6, 5], [1.5, 4]];
const line = (pts, s, over = {}) => ({
  type: 'line', attrs: { coordinates: pts },
  styles: { style: s.d ? 'dashed' : 'solid', dashedValue: DASH[s.d], color: s.c, size: s.w, ...over },
});
const hit = segs => ({ type: 'hit', attrs: { segs } });
const poly = (pts, s) => [
  s.fill && { type: 'polygon', attrs: { coordinates: pts }, styles: { style: 'fill', color: rgba(s.c, 0.16) } },
  line([...pts, pts[0]], s),
  hit(pts.map((p, i) => [p, pts[(i + 1) % pts.length]])),
];
const label = (x, y, text, color, align = 'left', baseline = 'middle', size = 11) => ({
  type: 'text', ignoreEvent: true, attrs: { x, y, text, align, baseline },
  styles: { style: 'fill', color, size, family: FONT, weight: 'normal', borderSize: 0, backgroundColor: 'transparent', paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 },
});
/** Продовжити відрізок a→b далеко за екран. */
const beyond = (a, b) => {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < 0.01) return b;
  const k = 20000 / l;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
};

/** Частина відрізка, що видно на екрані; null — жодної. */
function seen(a, b, e) {
  let lo = 0, hi = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x], [dx, e.w - a.x], [-dy, a.y], [dy, e.h - a.y]]) {
    if (!p) { if (q < 0) return null; } else if (p < 0) lo = Math.max(lo, q / p); else hi = Math.min(hi, q / p);
  }
  return lo < hi ? [lo, hi].map(t => ({ x: a.x + dx * t, y: a.y + dy * t })) : null;
}
/** Напис на лінії a→b. Там, де лінія нескінченна (all), місце рахується від видимої частини — напис не ховається за край. */
function caption([a, b], s, e, all) {
  const l = s.cap ? (all ? seen(a, b, e) : [a, b]) : null;
  if (!l) return [];
  // читається зліва направо, на вертикалі — знизу вгору
  const [p, q] = l[0].x < l[1].x || (l[0].x === l[1].x && l[0].y > l[1].y) ? l : [l[1], l[0]], angle = Math.atan2(q.y - p.y, q.x - p.x), k = { left: 0, center: 0.5, right: 1 }[s.lx], gap = { left: 6, center: 0, right: -6 }[s.lx];
  return [{ type: 'cap', attrs: { x: p.x + (q.x - p.x) * k + Math.cos(angle) * gap, y: p.y + (q.y - p.y) * k + Math.sin(angle) * gap, angle, text: String(s.cap), align: s.lx, dy: { top: -s.w - 3, mid: 0, bot: s.w + 3 }[s.ly] }, styles: { color: s.c, bg: e.bg } }];
}

export const FIB = [
  [-0.61, '#2962ff', 1], [-0.27, '#ab47bc', 1], [-0.18, '#26a69a', 1],
  [0, '#787b86', 1], [0.236, '#f23645', 1], [0.382, '#ff9800', 1], [0.5, '#4caf50', 1], [0.618, '#089981', 1], [0.786, '#00bcd4', 1],
  [1, '#787b86', 1], [1.272, '#ab47bc', 0], [1.618, '#2962ff', 1], [2, '#5c6bc0', 0], [2.618, '#f23645', 0], [3.618, '#9c27b0', 0], [4.236, '#e91e63', 0],
].map(([v, c, on]) => ({ v, c, on: !!on }));

// Дзеркальна сітка: ті самі рівні по обидва боки нуля, пара має один колір.
const HALF = [
  [0.055, '#7e57c2'], [0.086, '#ab47bc'], [0.114, '#ba68c8'], [0.118, '#ba68c8'], [0.146, '#e91e63'], [0.18, '#ec407a'], [0.214, '#ef5350'], [0.236, '#f23645'], [0.272, '#ff7043'],
  [0.333, '#ffa726'], [0.382, '#ff9800'], [0.414, '#d4a017'], [0.444, '#9ccc65'], [0.5, '#4caf50'], [0.55, '#26a69a'], [0.618, '#089981'], [0.666, '#00acc1'], [0.705, '#00bcd4'], [0.707, '#00bcd4'],
  [0.75, '#29b6f6'], [0.786, '#2196f3'], [0.886, '#2962ff'], [0.9, '#5c6bc0'], [0.95, '#7986cb'], [1, '#787b86'],
];
const steps = n => Array.from({ length: n + 1 }, (_, i) => +(i / n).toFixed(3));
/** Набори рівнів другої фіби: [назва, рівні від 0 до 1, рівні за нулем — якщо вони не такі самі]. 0 і 1 є в кожному. */
const SETS = {
  main: [tr('Основні'), [0, ...HALF.map(([v]) => v)]],
  trade: [tr('Торгові'), [0, 0.236, 0.382, 0.5, 0.618, 0.786, 0.86, 1], [0.18, 0.27, 0.618]], // ті самі, що в автофібоначчі
  std: [tr('Класичні'), [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1], [0.272, 0.618, 1]],
  gold: [tr('Золотий переріз'), [0, 0.055, 0.09, 0.114, 0.146, 0.18, 0.214, 0.236, 0.382, 0.5, 0.618, 0.707, 0.764, 0.786, 0.854, 0.886, 0.91, 0.945, 1], [0.13, 0.236, 0.272, 0.382, 0.414, 0.5, 0.618, 0.764, 1]],
  part: [tr('Частки'), [0, 0.125, 0.25, 0.333, 0.375, 0.5, 0.625, 0.666, 0.75, 0.875, 1]],
  step5: [tr('Круглі'), steps(20)],
  step25: [tr('Крок 0.025'), steps(40)],
  own: [tr('Кастомні'), [0, 0.033, 0.0382, 0.044, 0.065, 0.086, 0.095, 0.105, 0.112, 0.118, 0.13, 0.135, 0.144, 0.155, 0.1618, 0.17, 0.176, 0.19, 0.195, 0.285, 0.295, 0.309, 0.314, 0.315, 0.34, 0.345, 0.3618, 0.366, 0.372, 0.39, 0.414, 0.444, 1]],
};
// перші набори, 24.12: фіби з ними лишаються як були, доки людина не торкнеться набору
const OLD = { classic: 'std', round: 'step5', extra: 'gold', golden: 'gold', custom: 'own', more: 'own' };
export const setsOf = s => [...new Set(s.sets.map(k => OLD[k] ?? k))];
const KNOWN = new Set(Object.values(SETS).flatMap(([, a, b = a]) => [...a, ...b]));
const setValues = s => new Set(s.sets.some(k => OLD[k]) ? s.lv.map(l => l.v).filter(v => KNOWN.has(Math.abs(v))) : s.sets.flatMap(k => { const [, a, b = a] = SETS[k]; return [...a, ...(s.neg ? b.filter(v => v).map(v => -v) : [])]; }));
/** Колір — від найближчого рівня основного набору. */
const tint = v => (v ? HALF.reduce((a, b) => (Math.abs(b[0] - Math.abs(v)) < Math.abs(a[0] - Math.abs(v)) ? b : a))[1] : '#787b86');
/** Нові набори чи розширення до −1: міняється лише різниця, тож змінені й вимкнені руками рівні лишаються. */
export function useSets(s, patch = {}) {
  const next = { sets: setsOf(s), neg: s.neg, ...patch }, old = setValues(s), want = setValues(next);
  const kept = s.lv.filter(l => !old.has(l.v) || want.has(l.v)).map(l => (want.has(l.v) && !old.has(l.v) ? { ...l, on: true } : l));
  const added = [...want].filter(v => !old.has(v) && !kept.some(l => l.v === v)).map(v => ({ v, c: tint(v), on: true }));
  return { ...next, lv: [...kept, ...added].sort((a, b) => a.v - b.v) };
}

/** Кроки рівномірної сітки звичайної фіби й фіби −1…1; 0 — без кроку: рівні ті, що вибрала людина. */
export const STEPS = [0, 0.5, 0.25, 0.2, 0.125, 0.1, 0.05, 0.025];
/** Звичайна фіба й фіба −1…1 стоять на тих самих двох точках, тож одна стає іншою. */
export const TWIN = { fib: 'fib2', fib2: 'fib' };
/** Рівень за межами 0…1: на крок він не зважає. */
export const outer = l => l.v < 0 || l.v > 1;
export const stepOf = s => (STEPS.includes(s.step) ? s.step : 0);
const whole = x => Math.abs(x - Math.round(x)) < 1e-6;
/** Через який крок підписувати рівну сітку, щоб рядки не злипались. lv — її рівні за зростанням. */
const spaced = (lv, step) => [...STEPS].reverse().filter(x => x >= step && whole(x / step)).find(x => lv.filter(l => whole(l.v / x)).every((l, i, all) => !i || Math.abs(l.y - all[i - 1].y) >= 12)) ?? 1;
/** Що малює фіба. З кроком — рівна сітка (even), а з власних рівнів звичайної лишаються ті, що за межами 0…1. */
function drawn({ tool, s }) {
  const own = s.lv.filter(l => l.on), step = stepOf(s), both = tool === 'fib2';
  if (!step) return own;
  return [...steps(Math.round(1 / step)).flatMap(v => (both && s.neg && v ? [-v, v] : [v])).map(v => ({ v, c: tint(v), even: true })), ...(both ? [] : own.filter(outer))];
}

const KEY = [0, 1, 0.618, 0.5, 0.382, -0.27, -0.61, 0.786, 1.618, 0.236, -0.18];
const KEY2 = [0, 1, 0.618, 0.5, 0.382, 0.786, 0.236, 0.27, 0.86, 0.886, 0.272, 0.146, 0.705, 0.333, 0.18, 0.666, 0.086, 0.414, 0.55, 0.75, 0.118, 0.444, 0.214, 0.95, 0.055, 0.9, 0.707, 0.764, 0.854, 0.114, 0.13, 0.25, 0.125, 0.375, 0.625, 0.875, 0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.15, 0.35, 0.45, 0.65, 0.85, 0.05, 0.09, 0.91, 0.945, 0.309];

/** Ціна рівня рахується з цін, а не з пікселів — тому вірна і на логарифмічній шкалі. */
export function fibPrice(tool, pts, s, lv) {
  if (tool === 'fibext') {
    const move = pts[1].v - pts[0].v;
    return pts[2].v + move * (s.rev ? -lv : lv);
  }
  const [a, b] = s.rev ? [pts[0].v, pts[1].v] : [pts[1].v, pts[0].v];
  return a + (b - a) * lv;
}

const box2 = (x0, y0, x1, y1, color, quiet) => ({
  type: 'rect', ignoreEvent: !!quiet, attrs: { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) },
  styles: { style: 'fill', color, borderSize: 0 },
});
/** Підпис на кольоровій плашці, що не вилазить за край графіка. */
const tag = (e, x, y, text, color, align = 'center', baseline = 'middle') => {
  const w = text.length * 6.3 + 12, l = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, at = Math.max(2, Math.min(e.w - w - 2, l));
  return { type: 'text', ignoreEvent: true, attrs: { x: at, y, text, align: 'left', baseline }, styles: { style: 'fill', color: e.on(color), size: 11, family: FONT, weight: 'normal', borderSize: 0, borderRadius: 3, backgroundColor: color, paddingLeft: 6, paddingRight: 6, paddingTop: 3, paddingBottom: 3 } };
};
const pct = v => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}%`;

const GANN = [[0, '#787b86'], [0.25, '#ff9800'], [0.382, '#00bcd4'], [0.5, '#4caf50'], [0.618, '#089981'], [0.75, '#2962ff'], [1, '#787b86']].map(([v, c]) => ({ v, c, on: true }));

/** Коробка Ганна: рівні ціни від першої точки до другої та рівні часу так само. */
function gann(c, m, e) {
  if (c.length < 2) return [];
  const s = m.s, [a, b] = c, [p, q] = m.pts, X = v => a.x + (b.x - a.x) * v, val = v => (s.rev ? q.v + (p.v - q.v) * v : p.v + (q.v - p.v) * v), xl = Math.min(a.x, b.x), top = Math.min(a.y, b.y), low = Math.max(a.y, b.y), xr = Math.max(a.x, b.x);
  const pr = s.lv.filter(l => l.on).map(l => ({ ...l, c: e.ink(l.c), y: e.y(val(l.v)) })).sort((i, j) => i.v - j.v), tm = s.tl.filter(l => l.on).map(l => ({ ...l, c: e.ink(l.c), x: X(l.v) })).sort((i, j) => i.v - j.v);
  const out = [], segs = [];
  if (s.fill) {
    for (let i = 1; i < pr.length; i++) out.push(box2(a.x, pr[i - 1].y, b.x, pr[i].y, rgba(pr[i].c, 0.09), true));
    for (let i = 1; i < tm.length; i++) out.push(box2(tm[i - 1].x, a.y, tm[i].x, b.y, rgba(tm[i].c, 0.09), true));
  }
  let last = null;
  for (const l of pr) {
    const g = [{ x: a.x, y: l.y }, { x: b.x, y: l.y }];
    out.push(line(g, { ...s, c: l.c })); segs.push(g);
    if (last === null || Math.abs(last - l.y) >= 12) { out.push(xl > 34 ? label(xl - 5, l.y, String(l.v), l.c, 'right') : label(xl + 4, l.y - 2, String(l.v), l.c, 'left', 'bottom')); last = l.y; }
  }
  last = null;
  for (const l of tm) {
    const g = [{ x: l.x, y: a.y }, { x: l.x, y: b.y }];
    out.push(line(g, { ...s, c: l.c })); segs.push(g);
    if (last === null || Math.abs(last - l.x) >= 26) { out.push(label(l.x, low + 4 > e.h - 14 ? top - 4 : low + 4, String(l.v), l.c, 'center', low + 4 > e.h - 14 ? 'bottom' : 'top')); last = l.x; }
  }
  if (s.angles) for (const l of pr) if (l.v > 0 && l.v <= 1) for (const to of [{ x: b.x, y: a.y + (b.y - a.y) * l.v }, ...(l.v < 1 ? [{ x: X(l.v), y: b.y }] : [])]) out.push(line([a, to], { ...s, c: l.c, w: 1, d: 1 }));
  return [...out, hit(segs)];
}

/** Обсяг за проміжок: рядки всередині рамки, зона вартості яскравіша, лінія POC з ціною. */
function vprofile(c, m, e) {
  if (c.length < 2) return [];
  const s = m.s, { x0, x1, bars } = e.range(m), p = profile(bars, s.rows), ys = c.map(q => q.y);
  if (!p) return [line([{ x: x0, y: Math.min(...ys) }, { x: x1, y: Math.min(...ys) }, { x: x1, y: Math.max(...ys) }, { x: x0, y: Math.max(...ys) }, { x: x0, y: Math.min(...ys) }], { c: s.c, w: 1, d: 1 })];
  const full = Math.max(8, (x1 - x0) * 0.6), top = e.y(p.lo + p.step * p.n), low = e.y(p.lo), out = [box2(x0, top, x1, low, rgba(e.up, 0.05), false)];
  for (let i = 0; i < p.n; i++) {
    const [y0, y1] = [e.y(p.lo + i * p.step), e.y(p.lo + (i + 1) * p.step)].sort((a, b) => a - b), gap = y1 - y0 > 3 ? 1 : 0, k = i >= p.va[0] && i <= p.va[1] ? 0.75 : 0.32, u = full * p.up[i] / p.max, d = full * p.dn[i] / p.max;
    if (u > 0) out.push(box2(x0, y0, x0 + u, y1 - gap, rgba(e.up, k), true));
    if (d > 0) out.push(box2(x0 + u, y0, x0 + u + d, y1 - gap, rgba(e.dn, k), true));
  }
  const col = e.ink(s.c), y = e.y(p.price), xe = s.ext ? Math.max(e.w, x1) : x1, poc = [{ x: x0, y }, { x: xe, y }], dev = s.dpoc ? e.steps(p.dev, x0, x1) : [];
  if (s.va) for (const [v, t, up] of [[p.vah, 'VAH', !e.inv], [p.val, 'VAL', e.inv]]) { const yy = e.y(v); out.push(line([{ x: x0, y: yy }, { x: xe, y: yy }], { c: col, w: 1, d: 1 }), label(Math.min(xe, e.w) - 4, yy + (up ? -3 : 3), `${t} ${e.fmt(v)}`, col, 'right', up ? 'bottom' : 'top')); }
  // облямівка кольору тла відділяє лінію від стовпців; підпис POC лягає зверху
  if (dev.length) { const w = Math.max(1, s.w - 0.5); out.push(line(dev, { c: rgba(e.bg, 0.75), w: w + 2, d: 0 }), line(dev, { c: col, w, d: 0 })); }
  out.push(line(poc, s, { color: col }), s.ext ? tag(e, e.w - 2, y, `POC ${e.fmt(p.price)}`, col, 'right') : tag(e, x1 + 3, y, `POC ${e.fmt(p.price)}`, col, 'left'));
  return [...out, hit([poc, ...dev.slice(1).map((q, i) => [dev[i], q]), [{ x: x0, y: top }, { x: x0, y: low }], [{ x: x1, y: top }, { x: x1, y: low }]])];
}

/** Середня ціна, зважена за обсягом, від вибраної свічки. */
function avwap(c, m, e) {
  const v = e.vwap(m);
  if (!v || v.length < 2) return [{ type: 'ell', attrs: { x: c[0].x, y: c[0].y, rx: 4, ry: 4 }, styles: { color: m.s.c, size: 2, dash: [], fill: null } }];
  return [line(v, m.s), hit(v.slice(1).map((p, i) => [v[i], p]))];
}

/** Лонг і шорт: точки — вхід, ціль (і правий край), стоп. */
function position(c, m, e) {
  if (c.length < 3) return [];
  const [p, t, s] = m.pts, x0 = c[0].x, x1 = c[1].x, mid = (x0 + x1) / 2, up = (t.v >= p.v) !== e.inv, G = '#089981', R = '#f23645';
  const win = Math.abs(t.v - p.v), loss = Math.abs(s.v - p.v), above = up ? 'bottom' : 'top', below = up ? 'top' : 'bottom', d = up ? -4 : 4;
  return [
    box2(x0, c[0].y, x1, c[1].y, rgba(G, 0.2)), box2(x0, c[0].y, x1, c[2].y, rgba(R, 0.2)),
    line([{ x: x0, y: c[0].y }, { x: x1, y: c[0].y }], { c: e.ink('#787b86'), w: m.s.w, d: m.s.d }),
    tag(e, mid, c[1].y + d, `${tr('Ціль')} ${e.fmt(t.v)} (${pct((t.v / p.v - 1) * 100)})`, G, 'center', above),
    tag(e, mid, c[2].y - d, `${tr('Стоп')} ${e.fmt(s.v)} (${pct((s.v / p.v - 1) * 100)})`, R, 'center', below),
    tag(e, mid, c[0].y + (up ? 17 : -17), `${tr('Вхід')} ${e.fmt(p.v)} · R/R ${loss ? (win / loss).toFixed(2) : '—'}`, '#434651'),
  ];
}
const side = k => ({ // ціль і стоп не переходять через вхід
  expand(q, at) { return [q, at(110, -k * 0.16), at(0, k * 0.08)]; },
  handles: [
    { get: p => p[0], set: (p, q) => { const [a, b] = [p[1].v, p[2].v].sort((x, y) => x - y); p[0].v = Math.max(a, Math.min(b, q.v)); if (q.t < p[1].t) p[0].t = p[2].t = q.t; } },
    { get: p => ({ t: p[0].t, v: p[1].v }), set: (p, q) => { p[1].v = k * Math.max(k * q.v, k * p[0].v); } },
    { get: p => ({ t: p[0].t, v: p[2].v }), set: (p, q) => { p[2].v = k * Math.min(k * q.v, k * p[0].v); } },
    { get: p => ({ t: p[1].t, v: p[0].v }), set: (p, q) => { if (q.t > p[0].t) p[1].t = q.t; } },
  ],
});

/** Вимір: різниця ціни, свічки, час і обсяг між двома точками. */
function measure(c, m, e) {
  if (c.length < 2) return [];
  const [a, b] = c, [p, q] = m.pts, dv = q.v - p.v, up = (dv >= 0) !== e.inv, col = dv >= 0 ? '#2962ff' : '#f23645', midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2, L = 6, sx = Math.sign(b.x - a.x) || 1, sy = Math.sign(b.y - a.y) || 1, s = { c: e.ink(col), w: 1, d: 0 }, i = e.span(m);
  const y = b.y + (up ? -8 : 8), base = up ? 'bottom' : 'top', far = up ? -20 : 20;
  return [
    box2(a.x, a.y, b.x, b.y, rgba(col, 0.16)),
    line([{ x: midX, y: a.y }, { x: midX, y: b.y }], s), line([{ x: midX - L, y: b.y - sy * L }, { x: midX, y: b.y }, { x: midX + L, y: b.y - sy * L }], s),
    line([{ x: a.x, y: midY }, { x: b.x, y: midY }], s), line([{ x: b.x - sx * L, y: midY - L }, { x: b.x, y: midY }, { x: b.x - sx * L, y: midY + L }], s),
    tag(e, midX, y + far, `${dv < 0 ? '−' : '+'}${e.fmt(Math.abs(dv))} (${pct(p.v ? (dv / p.v) * 100 : 0)})`, col, 'center', base), tag(e, midX, y, i, col, 'center', base),
  ];
}

/** Вила Ендрюса: медіана з першої точки через середину другої й третьої, паралельні на 0.5 і 1. */
function fork(c, m, e) {
  if (c.length < 2) return [];
  if (c.length < 3) return [line([c[0], c[1]], m.s)];
  const [a, b, d] = c, mid = { x: (b.x + d.x) / 2, y: (b.y + d.y) / 2 }, far = beyond(a, mid), v = { x: far.x - a.x, y: far.y - a.y };
  const from = k => ({ x: mid.x + (b.x - mid.x) * k, y: mid.y + (b.y - mid.y) * k }), run = k => { const o = from(k); return [o, { x: o.x + v.x, y: o.y + v.y }]; };
  const [u, w] = [run(1), run(-1)];
  return [
    m.s.fill && { type: 'polygon', ignoreEvent: true, attrs: { coordinates: [u[0], u[1], w[1], w[0]] }, styles: { style: 'fill', color: rgba(m.s.c, 0.08) } },
    line([a, far], m.s), line([b, d], m.s), line(u, m.s), line(w, m.s), line(run(0.5), { ...m.s, w: 1, d: 1 }), line(run(-0.5), { ...m.s, w: 1, d: 1 }), hit([[a, far], u, w, [b, d]]), ...caption([a, far], m.s, e, true),
  ];
}

function fib(c, m, e) {
  const s = m.s, ext = m.tool === 'fibext', need = ext ? 3 : 2;
  const guide = [];
  if (s.trend !== false || c.length < need)
    for (let i = 1; i < c.length; i++) guide.push(line([c[i - 1], c[i]], { c: e.ink('#787b86'), w: 1, d: 1 }));
  if (c.length < need) return guide;
  let [xl, xr] = ext ? [c[1].x, c[2].x] : [c[0].x, c[1].x];
  if (xl > xr) [xl, xr] = [xr, xl];
  if (xr - xl < 40) xr = xl + 40;
  const x0 = s.left ? 0 : xl, x1 = s.right ? e.w : xr;
  const lv = drawn(m).map(l => { const v = fibPrice(m.tool, m.pts, s, l.v); return { ...l, c: e.ink(s.one ? s.c : l.c), price: v, y: e.y(v) }; }).sort((a, b) => a.v - b.v);
  const out = [];
  if (s.fill) for (let i = 1; i < lv.length; i++) out.push({
    type: 'rect', ignoreEvent: true, attrs: { x: x0, y: Math.min(lv[i].y, lv[i - 1].y), width: x1 - x0, height: Math.abs(lv[i].y - lv[i - 1].y) },
    styles: { style: 'fill', color: rgba(lv[i].c, 0.12), borderSize: 0 },
  });
  // коли рівні стоять впритул, лишаємо підписи головних, а на рівній сітці — через однаковий проміжок
  const step = stepOf(s), every = step && spaced(lv.filter(l => l.even), step);
  const dense = m.tool === 'fib2' || step && step < 0.1, rank = l => (dense ? KEY2.indexOf(Math.abs(l.v)) : KEY.indexOf(l.v)) + 1 || 99, room = (s, k) => rank(s) - rank(k) || (dense ? Math.abs(s.v) - Math.abs(k.v) : 0), shown = [];
  for (const l of [...lv].sort(room)) if ((!l.even || whole(l.v / every)) && shown.every(k => Math.abs(k.y - l.y) >= 12)) shown.push(l);
  // густа сітка: підписи стоять однією колонкою, а всередині лежать на плашках поверх усіх ліній
  const name = l => `${l.v} (${e.fmt(l.price)})`, wide = l => name(l).length * 6.2 + 6, most = dense ? Math.max(0, ...shown.map(wide)) : 0;
  const segs = [], texts = [];
  for (const l of lv) {
    const a = { x: x0, y: l.y }, b = { x: x1, y: l.y };
    out.push(line([a, b], { ...s, c: l.c }));
    segs.push([a, b]);
    if (!shown.includes(l)) continue;
    const w = most || wide(l), from = Math.max(x0, 0), to = Math.min(x1, e.w);
    // збоку від рівнів, а якщо там край екрана — усередині; «на лінії» там нечитно, тож над нею
    const aside = s.lx === 'left' ? x0 >= w : s.lx === 'right' && x1 + w <= e.w, ly = !dense && s.ly === 'mid' && !aside && s.lx !== 'center' ? 'top' : s.ly;
    if (!aside && from >= to) continue; // уся фіба за краєм екрана
    const [x, align] = s.lx === 'center' ? [(from + to) / 2, 'center'] : (s.lx === 'left') === aside ? [s.lx === 'left' ? x0 - 5 : to - 4, 'right'] : [s.lx === 'left' ? from + 4 : x1 + 5, 'left'];
    const text = label(x, l.y + { top: -3, mid: 0, bot: 3 }[ly], name(l), l.c, align, { top: 'bottom', mid: 'middle', bot: 'top' }[ly]);
    if (!aside && (dense || ly === 'mid')) Object.assign(text.styles, { backgroundColor: e.bg, paddingLeft: 4, paddingRight: 4 });
    (dense ? texts : out).push(text);
  }
  if (s.trend !== false) for (let i = 1; i < c.length; i++) segs.push([c[i - 1], c[i]]);
  return [...out, ...guide, ...texts, hit(segs)];
}

const one = (f, all) => (c, m, e) => { const l = f(c, m, e); return [line(l, m.s), hit([l]), ...caption(l, m.s, e, all)]; };
const two = (f, all) => (c, m, e) => (c.length < 2 ? [] : one(f, all)(c, m, e));

// дві додаткові ручки на протилежних кутах
const CORNERS = [
  { get: p => ({ t: p[1].t, v: p[0].v }), set: (p, q) => { p[1].t = q.t; p[0].v = q.v; } },
  { get: p => ({ t: p[0].t, v: p[1].v }), set: (p, q) => { p[0].t = q.t; p[1].v = q.v; } },
];
const FIB_OPTS = [['trend', tr('Лінія тренду')], ['right', tr('Продовжити праворуч')], ['left', tr('Продовжити ліворуч')], ['rev', tr('Розвернути рівні')]], FIB_DEF = { trend: true, left: false, right: false, rev: false, lx: 'left', ly: 'mid' };

/**
 * cap — на лінії може бути напис; n — скільки точок ставить людина; fig — фігури. fixed — кольори задані змістом; plain — без вигляду лінії;
 * one — рівні можна малювати одним кольором; lv — набори рівнів для редактора; opts — перемикачі; def — початкові налаштування; range — пам’ятає таймфрейм точок.
 */
export const TOOLS = {
  trend: { n: 2, name: tr('Лінія тренду'), g: tr('Лінії'), cap: true, fig: two(c => [c[0], c[1]]) },
  ray: { n: 2, name: tr('Промінь'), g: tr('Лінії'), cap: true, fig: two(c => [c[0], beyond(c[0], c[1])], true) },
  ext: { n: 2, name: tr('Пряма'), g: tr('Лінії'), cap: true, fig: two(c => [beyond(c[1], c[0]), beyond(c[0], c[1])], true) },
  hline: { n: 1, name: tr('Горизонтальна лінія'), g: tr('Лінії'), only: 'v', cap: true, fig: one((c, m, e) => [{ x: 0, y: c[0].y }, { x: e.w, y: c[0].y }], true) },
  hray: { n: 1, name: tr('Горизонтальний промінь'), g: tr('Лінії'), cap: true, fig: one((c, m, e) => [c[0], { x: Math.max(e.w, c[0].x), y: c[0].y }], true) },
  vline: { n: 1, name: tr('Вертикальна лінія'), g: tr('Лінії'), only: 't', cap: true, fig: one((c, m, e) => [{ x: c[0].x, y: 0 }, { x: c[0].x, y: e.h }], true) },
  channel: {
    n: 3, name: tr('Паралельний канал'), g: tr('Лінії'), fill: true, cap: true,
    fig(c, m, e) {
      if (c.length < 2) return [];
      if (c.length < 3) return [line([c[0], c[1]], m.s)];
      const dx = c[1].x - c[0].x, k = dx ? (c[1].y - c[0].y) / dx : 0;
      const off = c[2].y - (c[0].y + k * (c[2].x - c[0].x));
      const a = { x: c[0].x, y: c[0].y + off }, b = { x: c[1].x, y: c[1].y + off };
      const mid = [{ x: c[0].x, y: c[0].y + off / 2 }, { x: c[1].x, y: c[1].y + off / 2 }];
      return [
        m.s.fill && { type: 'polygon', attrs: { coordinates: [c[0], c[1], b, a] }, styles: { style: 'fill', color: rgba(m.s.c, 0.12) } },
        line([c[0], c[1]], m.s), line([a, b], m.s), line(mid, { ...m.s, w: 1, d: 1 }), hit([[c[0], c[1]], [a, b]]), ...caption([c[0], c[1]], m.s, e),
      ];
    },
  },
  fork: { n: 3, name: tr('Вила Ендрюса'), g: tr('Лінії'), fill: true, cap: true, fig: fork },
  fib: { n: 2, name: tr('Корекція Фібоначчі'), g: tr('Фібоначчі й Ганн'), fill: true, fig: fib, thin: true, one: true, lv: { lv: tr('Рівні') }, opts: FIB_OPTS, def: () => ({ lv: FIB.map(l => ({ ...l })), ...FIB_DEF }) },
  fib2: { n: 2, name: tr('Фібоначчі −1…1'), g: tr('Фібоначчі й Ганн'), fill: true, fig: fib, thin: true, one: true, sets: SETS, lv: { lv: tr('Рівні') }, opts: FIB_OPTS, def: () => ({ fill: false, neg: true, ...useSets({ sets: [], neg: true, lv: [] }, { sets: ['main'] }), ...FIB_DEF }) },
  fibext: { n: 3, name: tr('Розширення Фібоначчі'), g: tr('Фібоначчі й Ганн'), fill: true, fig: fib, thin: true, one: true, lv: { lv: tr('Рівні') }, opts: FIB_OPTS, def: () => ({ lv: FIB.map(l => ({ ...l, on: l.on && l.v >= 0 })), ...FIB_DEF }) },
  gann: { n: 2, name: tr('Коробка Ганна'), g: tr('Фібоначчі й Ганн'), fill: true, fig: gann, thin: true, extra: CORNERS, lv: { lv: tr('Рівні ціни'), tl: tr('Рівні часу') }, opts: [['angles', tr('Кути')], ['rev', tr('Розвернути рівні')]], def: () => ({ lv: GANN.map(l => ({ ...l })), tl: GANN.map(l => ({ ...l })), angles: false, rev: false }) },
  vp: { n: 2, name: tr('Обсяг за ціною (POC)'), g: tr('Обсяг і вимір'), range: true, fig: vprofile, color: '#f23645', opts: [['dpoc', 'Developing POC'], ['ext', tr('Продовжити POC праворуч')], ['va', tr('Межі зони вартості')]], rows: [24, 50, 100], def: () => ({ rows: 24, dpoc: true, ext: false, va: false }) },
  vwap: { n: 1, name: tr('VWAP від точки'), g: tr('Обсяг і вимір'), onBar: true, fig: avwap },
  long: { n: 1, name: tr('Довга позиція'), g: tr('Обсяг і вимір'), fixed: true, thin: true, fig: position, ...side(1) },
  short: { n: 1, name: tr('Коротка позиція'), g: tr('Обсяг і вимір'), fixed: true, thin: true, fig: position, ...side(-1) },
  measure: { n: 2, name: tr('Вимір ціни й часу'), g: tr('Обсяг і вимір'), fixed: true, plain: true, thin: true, fig: measure },
  rect: {
    n: 2, name: tr('Прямокутник'), g: tr('Фігури'), fill: true,
    fig: (c, m) => (c.length < 2 ? [] : poly([c[0], { x: c[1].x, y: c[0].y }, c[1], { x: c[0].x, y: c[1].y }], m.s)),
    extra: CORNERS,
  },
  ellipse: {
    n: 2, name: tr('Коло'), g: tr('Фігури'), fill: true,
    fig: (c, m) => (c.length < 2 ? [] : [{
      type: 'ell', attrs: { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2, rx: Math.abs(c[1].x - c[0].x) / 2, ry: Math.abs(c[1].y - c[0].y) / 2 },
      styles: { color: m.s.c, size: m.s.w, dash: DASH[m.s.d], fill: m.s.fill ? rgba(m.s.c, 0.16) : null },
    }]),
  },
  tri: { n: 3, name: tr('Трикутник'), g: tr('Фігури'), fill: true, fig: (c, m) => (c.length < 2 ? [] : c.length < 3 ? [line(c, m.s)] : poly(c, m.s)) },
  arrow: {
    n: 2, name: tr('Стрілка'), g: tr('Фігури'), cap: true,
    fig(c, m, e) {
      if (c.length < 2) return [];
      const [a, b] = c, ang = Math.atan2(b.y - a.y, b.x - a.x), L = 9 + m.s.w * 2;
      const wing = d => ({ x: b.x - L * Math.cos(ang + d), y: b.y - L * Math.sin(ang + d) });
      return [line([a, b], m.s), line([wing(0.5), b, wing(-0.5)], { ...m.s, d: 0 }), hit([[a, b]]), ...caption([a, b], m.s, e)];
    },
  },
  brush: { free: true, name: tr('Пензель'), g: tr('Фігури'), fig: (c, m) => (c.length < 2 ? [] : [line(c, m.s, { smooth: true }), hit(c.slice(1).map((p, i) => [c[i], p]))]) },
  text: {
    n: 1, name: tr('Текст'), g: tr('Фігури'),
    fig: (c, m) => [{
      type: 'text', attrs: { x: c[0].x, y: c[0].y, text: m.s.text || '…', align: 'left', baseline: 'bottom' },
      styles: { style: 'fill', color: m.s.c, size: 11 + m.s.w * 3, family: FONT, weight: 'normal', borderSize: 0, backgroundColor: 'transparent', paddingLeft: 4, paddingRight: 4, paddingTop: 4, paddingBottom: 4 },
    }],
  },
};

export const defaults = tool => ({
  c: TOOLS[tool].color ?? '#2962ff', w: tool === 'text' || TOOLS[tool].thin ? 1 : 2, d: 0,
  ...(TOOLS[tool].fill ? { fill: true } : {}),
  ...(TOOLS[tool].cap ? { cap: '', lx: 'center', ly: 'top' } : {}),
  ...TOOLS[tool].def?.(),
});
