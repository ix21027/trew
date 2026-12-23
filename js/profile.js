// Обсяг за ціною: рядки, POC (рядок із найбільшим обсягом) і зона вартості.

/** Обсяг свічки ділиться між рядками пропорційно тому, яку частину кожного вона накрила. */
export function profile(bars, rows, share = 0.7) {
  let lo = Infinity, hi = -Infinity;
  for (const k of bars) { if (k.low < lo) lo = k.low; if (k.high > hi) hi = k.high; }
  if (!Number.isFinite(lo)) return null;
  const n = hi > lo ? rows : 1, step = (hi - lo) / n, up = new Float64Array(n), dn = new Float64Array(n);
  const row = v => (step ? Math.max(0, Math.min(n - 1, Math.floor((v - lo) / step))) : 0);
  for (const k of bars) {
    const to = k.close > k.open ? up : dn, a = row(k.low), b = row(k.high), len = k.high - k.low;
    if (a === b || !len) { to[a] += k.volume; continue; }
    for (let r = a; r <= b; r++) to[r] += k.volume * Math.max(0, Math.min(k.high, r === n - 1 ? hi : lo + (r + 1) * step) - Math.max(k.low, lo + r * step)) / len;
  }
  const sum = up.map((v, i) => v + dn[i]);
  let total = 0, poc = 0;
  sum.forEach((v, i) => { total += v; if (v > sum[poc]) poc = i; });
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
  return { lo, step, n, up, dn, sum, max: sum[poc], total, poc, va: [a, b], price: lo + (poc + 0.5) * step, vah: lo + (b + 1) * step, val: lo + a * step };
}
