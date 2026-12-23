// Геометрія інструментів: з точок (px) робить фігури для графіка.
import { tr } from './i18n.js';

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

export const FIB = [
  [-0.61, '#2962ff', 1], [-0.27, '#ab47bc', 1], [-0.18, '#26a69a', 1],
  [0, '#787b86', 1], [0.236, '#f23645', 1], [0.382, '#ff9800', 1], [0.5, '#4caf50', 1], [0.618, '#089981', 1], [0.786, '#00bcd4', 1],
  [1, '#787b86', 1], [1.272, '#ab47bc', 0], [1.618, '#2962ff', 1], [2, '#5c6bc0', 0], [2.618, '#f23645', 0], [3.618, '#9c27b0', 0], [4.236, '#e91e63', 0],
].map(([v, c, on]) => ({ v, c, on: !!on }));

const KEY = [0, 1, 0.618, 0.5, 0.382, -0.27, -0.61, 0.786, 1.618, 0.236, -0.18];

/** Ціна рівня рахується з цін, а не з пікселів — тому вірна і на логарифмічній шкалі. */
export function fibPrice(tool, pts, s, lv) {
  if (tool === 'fibext') {
    const move = pts[1].v - pts[0].v;
    return pts[2].v + move * (s.rev ? -lv : lv);
  }
  const [a, b] = s.rev ? [pts[0].v, pts[1].v] : [pts[1].v, pts[0].v];
  return a + (b - a) * lv;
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
  const lv = s.lv.filter(l => l.on).map(l => { const v = fibPrice(m.tool, m.pts, s, l.v); return { ...l, c: e.ink(l.c), price: v, y: e.y(v) }; }).sort((a, b) => a.v - b.v);
  const out = [];
  if (s.fill) for (let i = 1; i < lv.length; i++) out.push({
    type: 'rect', ignoreEvent: true, attrs: { x: x0, y: Math.min(lv[i].y, lv[i - 1].y), width: x1 - x0, height: Math.abs(lv[i].y - lv[i - 1].y) },
    styles: { style: 'fill', color: rgba(lv[i].c, 0.12), borderSize: 0 },
  });
  // коли рівні стоять впритул, лишаємо підписи головних
  const room = (s, k) => (KEY.indexOf(s.v) + 1 || 99) - (KEY.indexOf(k.v) + 1 || 99), shown = [];
  for (const l of [...lv].sort(room)) if (shown.every(k => Math.abs(k.y - l.y) >= 12)) shown.push(l);
  const segs = [];
  for (const l of lv) {
    const a = { x: x0, y: l.y }, b = { x: x1, y: l.y };
    out.push(line([a, b], { ...s, c: l.c }));
    segs.push([a, b]);
    if (!shown.includes(l)) continue;
    const t = `${l.v} (${e.fmt(l.price)})`, w = t.length * 6.2 + 6;
    // ціна зліва від рівнів, а якщо там край екрана — над лінією
    out.push(x0 >= w ? label(x0 - 5, l.y, t, l.c, 'right') : label(Math.max(x0, 0) + 4, l.y - 3, t, l.c, 'left', 'bottom'));
  }
  if (s.trend !== false) for (let i = 1; i < c.length; i++) segs.push([c[i - 1], c[i]]);
  return [...out, ...guide, hit(segs)];
}

const one = f => (c, m, e) => { const l = f(c, m, e); return [line(l, m.s), hit([l])]; };
const two = f => (c, m, e) => (c.length < 2 ? [] : one(f)(c, m, e));

export const TOOLS = {
  trend: { n: 2, name: tr('Лінія тренду'), g: tr('Лінії'), fig: two(c => [c[0], c[1]]) },
  ray: { n: 2, name: tr('Промінь'), g: tr('Лінії'), fig: two(c => [c[0], beyond(c[0], c[1])]) },
  ext: { n: 2, name: tr('Пряма'), g: tr('Лінії'), fig: two(c => [beyond(c[1], c[0]), beyond(c[0], c[1])]) },
  hline: { n: 1, name: tr('Горизонтальна лінія'), g: tr('Лінії'), only: 'v', fig: one((c, m, e) => [{ x: 0, y: c[0].y }, { x: e.w, y: c[0].y }]) },
  hray: { n: 1, name: tr('Горизонтальний промінь'), g: tr('Лінії'), fig: one((c, m, e) => [c[0], { x: Math.max(e.w, c[0].x), y: c[0].y }]) },
  vline: { n: 1, name: tr('Вертикальна лінія'), g: tr('Лінії'), only: 't', fig: one((c, m, e) => [{ x: c[0].x, y: 0 }, { x: c[0].x, y: e.h }]) },
  channel: {
    n: 3, name: tr('Паралельний канал'), g: tr('Лінії'), fill: true,
    fig(c, m) {
      if (c.length < 2) return [];
      if (c.length < 3) return [line([c[0], c[1]], m.s)];
      const dx = c[1].x - c[0].x, k = dx ? (c[1].y - c[0].y) / dx : 0;
      const off = c[2].y - (c[0].y + k * (c[2].x - c[0].x));
      const a = { x: c[0].x, y: c[0].y + off }, b = { x: c[1].x, y: c[1].y + off };
      const mid = [{ x: c[0].x, y: c[0].y + off / 2 }, { x: c[1].x, y: c[1].y + off / 2 }];
      return [
        m.s.fill && { type: 'polygon', attrs: { coordinates: [c[0], c[1], b, a] }, styles: { style: 'fill', color: rgba(m.s.c, 0.12) } },
        line([c[0], c[1]], m.s), line([a, b], m.s), line(mid, { ...m.s, w: 1, d: 1 }), hit([[c[0], c[1]], [a, b]]),
      ];
    },
  },
  fib: { n: 2, name: tr('Корекція Фібоначчі'), g: tr('Фібоначчі'), fill: true, fig: fib },
  fibext: { n: 3, name: tr('Розширення Фібоначчі'), g: tr('Фібоначчі'), fill: true, fig: fib },
  rect: {
    n: 2, name: tr('Прямокутник'), g: tr('Фігури'), fill: true,
    fig: (c, m) => (c.length < 2 ? [] : poly([c[0], { x: c[1].x, y: c[0].y }, c[1], { x: c[0].x, y: c[1].y }], m.s)),
    // дві додаткові ручки на протилежних кутах
    extra: [
      { get: p => ({ t: p[1].t, v: p[0].v }), set: (p, q) => { p[1].t = q.t; p[0].v = q.v; } },
      { get: p => ({ t: p[0].t, v: p[1].v }), set: (p, q) => { p[0].t = q.t; p[1].v = q.v; } },
    ],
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
    n: 2, name: tr('Стрілка'), g: tr('Фігури'),
    fig(c, m) {
      if (c.length < 2) return [];
      const [a, b] = c, ang = Math.atan2(b.y - a.y, b.x - a.x), L = 9 + m.s.w * 2;
      const wing = d => ({ x: b.x - L * Math.cos(ang + d), y: b.y - L * Math.sin(ang + d) });
      return [line([a, b], m.s), line([wing(0.5), b, wing(-0.5)], { ...m.s, d: 0 }), hit([[a, b]])];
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
  c: '#2962ff', w: tool === 'text' ? 1 : tool.startsWith('fib') ? 1 : 2, d: 0,
  ...(TOOLS[tool].fill ? { fill: true } : {}),
  ...(tool.startsWith('fib') ? { lv: FIB.map(l => ({ ...l, on: l.on && (tool === 'fib' || l.v >= 0) })), trend: true, left: false, right: false, rev: false } : {}),
});
