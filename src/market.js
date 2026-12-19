import { max, min, floor, round, clamp, mix, smooth, step, hill, random, dot } from "./tools.js";
// The long profile and the thin gap between its two centers are built from
// the same synthetic, tick-sized prints as the candles. No chart files needed.
const closes = [
  25, 28, 34, 32, 30, 26, 22, 23, 18, 21, 29, 31, 34, 39, 35, 41, 44, 38, 40, 34, 32, 33, 26, 30,
  21, 16, 20, 27, 30, 35, 32, 36, 31, 32, 25, 27, 24, 26, 30, 32, 35, 32, 33, 31, 25, 20, 23, 26,
  32, 33, 31, 26, 28, 25, 22, 24, 30, 31, 33, 32, 29, 30,
  // range lows give way, recovery, test of the highs
  27, 25, 21, 25, 20, 12, 16, 23, 22, 30, 34, 33, 31, 35, 33, 36,
  // displacement, reaction, a second leg and a smaller distribution
  41, 55, 63, 67, 65, 70, 68, 63, 57, 59, 51, 52, 56, 61, 60, 69, 74, 73, 78, 82, 80, 75, 71, 73,
  67, 69, 73, 78, 80, 77, 76, 78, 75, 74, 70, 69, 72, 71, 75, 77, 74, 75, 73, 74, 77, 76, 77, 75,
  76, 75, 74, 75, 76, 76,
];
const stamps = [
  [61, 0],
  [65, 1.9],
  [67, 2.35],
  [70, 3.6],
  [73, 5.4],
  [77, 7.5],
  [80, 8.1],
  [83, 9.65],
  [88, 11.95],
  [91, 13.3],
  [94, 14.05],
  [97, 15.3],
  [103, 17.7],
  [111, 20.3],
  [119, 22.4],
  [closes.length - 1, 25],
];
function barTime(i) {
  if (i < 61) return (i - 61) * 0.44;
  for (let k = 1; k < stamps.length; k++) {
    const [j, v] = stamps[k],
      [a, u] = stamps[k - 1];
    if (i <= j) return mix(u, v, (i - a) / (j - a));
  }
  return 25;
}
const bars = closes.map((close, i) => {
  const open = closes[i - 1] ?? close,
    r = random(i * 217 + 51),
    end = barTime(i),
    start = barTime(i - 1);
  const amp = i > 117 ? 0.44 : i > 97 ? 0.8 : 1,
    fast = [78, 79, 80, 93].includes(i);
  let lo = Math.min(open, close) - round((1 + r() * 4) * amp),
    hi = Math.max(open, close) + round((1 + r() * 4) * amp);
  if (i === 66) lo = 9;
  if (i === 77) lo = 32;
  if (i === 83) hi = 71;
  if (i === 88) lo = 47;
  if (i > 83 && i < 93) {
    lo = max(47, lo);
    hi = min(70, hi);
  }
  const steps = [
    open,
    close >= open ? lo : hi,
    round(mix(open, close, 0.52)),
    round(mix(open, close, 0.27)),
    close >= open ? hi : lo,
    close,
  ];
  const prints = [],
    n = fast ? 80 : 46;
  for (let j = 0; j < n; j++) {
    const f = (j / n) * 5,
      k = floor(f),
      v = mix(steps[k], steps[k + 1], f - k);
    prints.push([
      min(hi, max(lo, round(v + (r() - 0.5) * amp * 2))),
      round((1 + 6 * r()) * (fast ? 1.4 : i < 61 ? 0.54 : i >= 97 ? 0.95 : 1)),
    ]);
  }
  prints.push([close, 3]);
  return { open, close, start, end, lo, hi, prints };
});
const binCount = 98;
const cum = [],
  hist = new Float32Array(binCount);
for (const bar of bars) {
  cum.push(hist.slice());
  for (const [n, v] of bar.prints) hist[n] += v;
}
function snapshot(t) {
  let i = bars.findIndex((b) => b.end >= t);
  if (i < 0) i = bars.length - 1;
  const b = bars[i],
    p = clamp((t - b.start) / (b.end - b.start)),
    n = floor(p * (b.prints.length - 1));
  const bins = cum[i].slice();
  let hi = b.open,
    lo = b.open;
  for (let j = 0; j <= n; j++) {
    const [k, v] = b.prints[j];
    hi = max(hi, k);
    lo = min(lo, k);
    bins[k] += v;
  }
  const peak = max(...bins),
    poc = bins.indexOf(peak);
  let a = poc,
    h = poc,
    vol = peak,
    total = bins.reduce((v, n) => v + n, 0);
  while (vol < 0.7 * total) {
    if (a > 0 && (h === bins.length - 1 || bins[a - 1] >= bins[h + 1])) vol += bins[--a];
    else vol += bins[++h];
  }
  return { i, p, bins, poc, a, h, peak, last: { open: b.open, close: b.prints[n][0], lo, hi } };
}
function tape(g, t, { small, W, H, C, hover, storm }) {
  const { i, p, bins, poc, a, h, peak, last } = snapshot(t);
  const N = small ? 32 : 59,
    dx = (W * 0.825) / N,
    w = max(2, round(dx * 0.59)),
    xx = (k) => round(W * 0.831 - (i - k + p * 0.55 + smooth(p) * 0.45) * dx);
  const unit = H * (small ? 0.0043 : 0.00485),
    Y = (k) => round(H * (small ? 0.568 : 0.565) - k * unit);
  const tint = C[3],
    accent = C[8],
    v = (1 - step(21.7, 27.35, t)) * (1 - hover);
  const focus = 0.217 + 0.075 * storm;
  g.save();
  g.lineWidth = 1;
  g.strokeStyle = tint;
  if (v > 0) {
    const row = max(1, round(unit) - 1),
      barWidth = 0.119 * W;
    for (let k = 1; k < binCount; k++) {
      let m = (bins[k] * 0.66 + bins[k - 1] * 0.17 + (bins[k + 1] || 0) * 0.17) / peak;
      if (m < 0.004) continue;
      g.globalAlpha = (k === poc ? 0.68 : k >= a && k <= h ? 0.226 : 0.1) * v;
      g.fillStyle = k === poc ? accent : tint;
      g.fillRect(W, Y(k) - row / 2, -round(barWidth * m), row);
    }
    g.fillStyle = accent;
    g.globalAlpha = 0.29 * v;
    g.fillRect(0, Y(poc), W, 1);
    g.strokeStyle = tint;
    g.setLineDash([2, 6]);
    g.globalAlpha = 0.15 * v;
    for (const k of [a, h]) {
      g.beginPath();
      g.moveTo(W * 0.64, Y(k) + 0.5);
      g.lineTo(W, Y(k) + 0.5);
      g.stroke();
    }
    g.setLineDash([]);
  }
  for (let k = max(0, i - N - 2); k <= i; k++) {
    const bar = k === i ? last : bars[k],
      x = xx(k),
      hi = Y(bar.hi),
      lo = Y(bar.lo),
      o = Y(bar.open),
      c = Y(bar.close);
    const left = round(x - w / 2),
      up = c < o,
      top = min(o, c),
      bottom = max(o, c);
    if (x < -w) continue;
    const opacity = (k === i ? 0.56 : k > i - 3 ? 0.36 : focus) * v;
    if (opacity > 0.002) {
      g.fillStyle = tint;
      g.globalAlpha = opacity * (up ? 1.36 : 1);
      g.fillRect(x, hi, 1, top - hi);
      g.fillRect(x, bottom, 1, lo - bottom);
      if (up && bottom - top > 2) {
        g.lineWidth = small ? 1 : 1.25;
        g.strokeRect(left + 0.5, top + 0.5, w - 1, bottom - top - 1);
        g.globalAlpha = opacity * 0.11;
        g.fillRect(left, top, w, bottom - top);
      } else g.fillRect(left, top, w, max(1.5, bottom - top));
    }
  }
  // One retracement, referenced to the actual leg in this study.
  if (t > 9.65 && t < 16) {
    const l = bars[77].lo,
      hi = bars[83].hi,
      line = Y(hi - (hi - l) * 0.618);
    const start = max(12, xx(77) - dx * 1.5),
      end = xx(i) + dx * 0.72;
    g.globalAlpha = hill(9.65, 10.5, 13.7, 16, t) * 0.78;
    g.fillStyle = accent;
    g.fillRect(start, line, (end - start) * step(9.65, 10.52, t), 1.3);
    g.font = "500 11px Instrument, monospace";
    g.fillText(".618", start, line - 6);
    if (t >= 11.73) dot(g, xx(88), line, 2.35);
  }
  g.restore();
}

export { closes, snapshot, tape };
