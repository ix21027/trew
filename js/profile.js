// Обсяг за ціною: рядки, POC (рядок із найбільшим обсягом) і зона вартості.

const memo = new WeakMap();
/** Той самий масив свічок малюється щокадру, тож рахуємо його раз. */
export function profile(bars, rows, share = 0.7) {
  const id = `${rows}|${share}`, got = memo.get(bars) ?? {};
  if (!(id in got)) { got[id] = count(bars, rows, share); memo.set(bars, got); }
  return got[id];
}

/**
 * Обсяг свічки ділиться між рядками пропорційно тому, яку частину кожного вона накрила.
 * dev — як ішов POC від початку проміжку: [час свічки, після якої він перейшов, ціна рядка].
 */
function count(bars, rows, share) {
  let lo = Infinity, hi = -Infinity;
  for (const k of bars) { if (k.low < lo) lo = k.low; if (k.high > hi) hi = k.high; }
  if (!Number.isFinite(lo)) return null;
  const n = hi > lo ? rows : 1, step = (hi - lo) / n, up = new Float64Array(n), dn = new Float64Array(n), sum = new Float64Array(n), dev = [];
  const row = v => (step ? Math.max(0, Math.min(n - 1, Math.floor((v - lo) / step))) : 0), mid = r => lo + (r + 0.5) * step;
  let total = 0, poc = -1;
  for (const k of bars) {
    if (!k.volume) continue;
    const to = k.close > k.open ? up : dn, a = row(k.low), b = row(k.high), len = k.high - k.low, was = poc;
    for (let r = a; r <= b; r++) {
      const v = a === b || !len ? k.volume : k.volume * Math.max(0, Math.min(k.high, r === n - 1 ? hi : lo + (r + 1) * step) - Math.max(k.low, lo + r * step)) / len;
      to[r] += v; sum[r] += v; total += v;
      if (poc < 0 || sum[r] > sum[poc] || (sum[r] === sum[poc] && r < poc)) poc = r;
    }
    if (poc !== was) dev.push([k.timestamp, mid(poc)]);
  }
  if (!total) return null;
  // як у TradingView: більший із двох сусідніх рядків; порівну — ближчий до POC, потім верхній; ряд, що перебирає ціль, уже не входить
  let a = poc, b = poc, left = total * share - sum[poc];
  while (a > 0 || b < n - 1) {
    const u = b < n - 1 ? sum[b + 1] : -1, d = a > 0 ? sum[a - 1] : -1;
    const top = u === d ? b + 1 - poc <= poc - a + 1 : u > d, v = top ? u : d;
    if (v > left) break;
    left -= v;
    if (top) b++; else a--;
  }
  return { lo, step, n, up, dn, sum, max: sum[poc], total, poc, dev, va: [a, b], price: mid(poc), vah: lo + (b + 1) * step, val: lo + a * step };
}
