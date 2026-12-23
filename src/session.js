import { abs, clamp, floor, hash, max, min, mix, random, round, sqrt } from "./math.js";
// One drawn session, in ticks. It is built the way a real one is: a price path
// with volume on it. Candles, VWAP, its deviations, the profile, value and the
// point of control are all worked out from that path, never placed by hand.
//
// Its anatomy was measured on real days when a break failed: a morning of
// uneven rotations, bars that shrink, a small look outside the range more than
// two deviations from VWAP, then a run about three times the size of the range.
//
// The run is 89 ticks, back 34, then 89 more: 144 in all, so the pullback is
// .382. It holds just above the old range high.
export const SEEDS = 2584;
export const LEG = { low: -21, high: 68, pullback: 34, top: 123 };
export const RANGE = { low: -18, high: 31 };
// `fail` looks outside, `drive` leaves, `first` ends the first push, `hold` is
// the pullback low, `top` ends the second push.
export const MARK = { coil: 54, fail: 68, drive: 70, first: 76, hold: 85, second: 87, top: 95 };
// Where a trader who saw it would act, and where they would be wrong.
export const TURNS = [
  { bar: 69.6, entry: -13, stop: -23, until: 76.4 },
  { bar: 86.2, entry: 39, stop: 29, until: 95.4 },
];

const pivots = [
  [0, 4], [3, 15], [6, 22], [9, 11], [13, -7], [16, 3], [19, 14], [22.5, 28], [26, 17], [28, 20], [33, -14],
  [36, 2], [38, 11], [41, -3], [44, 9], [48.5, 28], [52, 12], [54, 4], [57, 10], [60, 1], [63, 7], [65.5, -1], [67, -8],
  [68.5, -18], [69, -14], [70, -3], [71, 16], [72, 34], [73, 44], [74, 54], [75, 60], [76.5, 65], [78, 56], [79.5, 53], [80.5, 57],
  [83, 43], [84.5, 38], [85.5, 36], [87, 43], [88, 60], [89, 79], [90, 90], [91, 95], [92, 105], [93, 111], [94, 116],
  [95.5, 120], [97, 112], [100, 101], [103, 113], [106, 104], [109, 116], [113, 105], [117, 112], [120, 103], [123, 110], [128, 108],
];
const STEPS = 16,
  COUNT = 128;
const phase = (b) => (b < 54 ? 0 : b < 67 ? 1 : b < 70 ? 2 : b < 77 ? 3 : b < 87 ? 4 : b < 96 ? 5 : 6);
const wander = [3.3, 1.9, 1.7, 1.5, 2.1, 1.7, 2.3];
const path = [];
{
  const roll = random(90210),
    bell = () => roll() + roll() + roll() - 1.5;
  let off = 0,
    j = 1;
  for (let k = 0; k <= COUNT * STEPS; k++) {
    const b = k / STEPS,
      w = wander[phase(min(b, COUNT - 0.01))];
    while (j < pivots.length - 1 && pivots[j][0] < b) j++;
    const [a, va] = pivots[j - 1],
      [c, vc] = pivots[j];
    off = off * 0.62 + bell() * w * 1.55;
    let v = mix(va, vc, clamp((b - a) / (c - a))) + off;
    if (b < 67.9) v = clamp(v, RANGE.low + 1, RANGE.high);
    else if (b < 69.5) v = max(v, LEG.low + 1);
    else if (b < 77) v = min(v, LEG.high - 1);
    else if (b < 88) v = clamp(v, LEG.pullback + 1, LEG.high - 2);
    else v = min(v, LEG.top - 1);
    if (b > 98) v = max(v, 97);
    path.push(round(v));
  }
  const pin = (b, v) => (path[round(b * STEPS)] = v);
  pin(33.3, RANGE.low);
  pin(22.6, RANGE.high);
  pin(48.6, RANGE.high);
  pin(MARK.fail + 0.55, LEG.low);
  pin(MARK.first + 0.5, LEG.high);
  pin(MARK.hold + 0.45, LEG.pullback);
  pin(MARK.top + 0.5, LEG.top);
}
// The bar at a fractional position, as it stood at that moment.
export function forming(at) {
  const bar = min(COUNT - 1, floor(at)),
    from = bar * STEPS,
    to = min(from + max(1, round((at - bar) * STEPS)), from + STEPS);
  let low = path[from],
    high = low;
  for (let k = from; k <= to; k++) {
    low = min(low, path[k]);
    high = max(high, path[k]);
  }
  return { open: path[from], close: path[to], low, high, up: path[to] >= path[from] };
}
export const bars = Array.from({ length: COUNT }, (_, b) => forming(b + 0.9999));

// How busy each bar was. Quiet in the coil, loud when somebody is wrong, and
// drying up through the pullback.
const pace = [1, 0.5, 1.7, 2.2, 0.75, 2, 0.8];
export const volume = bars.map((b, i) => {
  const lift = i < 8 ? 1.6 - i * 0.07 : i === MARK.fail ? 2.6 : i === MARK.top ? 1.4 : i >= 78 && i < 87 ? 1.25 - (i - 78) * 0.07 : 1;
  return pace[phase(i)] * lift * (0.62 + 0.38 * ((b.high - b.low) / (phase(i) === 0 ? 11 : 13)));
});

// Every trade is one of the crowd, placed at the price and moment it happened.
export const CELL = 1.5;
export const prints = [];
{
  const each = 1500 / volume.reduce((a, b) => a + b);
  bars.forEach((b, bar) => {
    b.first = prints.length;
    const n = max(3, round(volume[bar] * each));
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n,
        s = bar * STEPS + min(STEPS - 1, floor(u * STEPS)),
        tick = path[s] + (path[s + 1] - path[s]) * hash(prints.length * 3 + 1);
      const i = prints.length;
      // Sold below the range, where there was nothing to sell into.
      const trapped = bar >= MARK.fail - 1 && bar < MARK.drive && tick < RANGE.low + 4;
      const rising = path[s + 1] === path[s] ? b.up : path[s + 1] > path[s];
      prints.push({ bar, u, tick, row: round(tick / CELL), col: hash(i * 5 + 11) - 0.5, buy: trapped ? false : hash(i * 7 + 3) < 0.86 === rising, trapped });
    }
    b.last = prints.length;
  });
}
const rows = new Map();
for (const p of prints) {
  p.rank = rows.get(p.row) || 0;
  rows.set(p.row, p.rank + 1);
}
export const profile = rows;
export const widest = max(...rows.values());

// Value: start at the busiest price and take the busier side until 70% is in.
export function value(from, to) {
  const count = new Map();
  let all = 0;
  for (const p of prints) if (p.bar >= from && p.bar < to) count.set(p.row, (count.get(p.row) || 0) + 1), all++;
  // The point of control is the longest row, whichever that is. A tie goes to
  // the row nearer the middle of the range.
  const at = (r) => count.get(r) || 0,
    keys = [...count.keys()],
    centre = (min(...keys) + max(...keys)) / 2;
  let poc = keys.reduce((a, b) => (at(b) > at(a) || (at(b) === at(a) && abs(b - centre) < abs(a - centre)) ? b : a)),
    low = poc,
    high = poc,
    held = at(poc);
  while (held < all * 0.7) {
    const up = at(high + 1) + at(high + 2),
      down = at(low - 1) + at(low - 2);
    if (up >= down) held += up, (high += 2);
    else held += down, (low -= 2);
  }
  return { poc, low, high };
}
// The same readings at the close of every bar, as they developed.
export const study = (() => {
  let v = 0,
    pv = 0,
    ppv = 0;
  const out = [];
  for (let bar = 0; bar < COUNT; bar++) {
    for (let i = bars[bar].first; i < bars[bar].last; i++) {
      const p = prints[i].tick;
      v++;
      pv += p;
      ppv += p * p;
    }
    const vwap = pv / v;
    out.push({ vwap, dev: sqrt(max(0, ppv / v - vwap * vwap)), ...value(0, bar + 1) });
  }
  return out;
})();
// Value moves house with the second push. This is where it settles.
export const later = value(MARK.second, COUNT);
export function reading(at) {
  const i = clamp(at - 1, 0, COUNT - 1),
    a = study[floor(i)],
    b = study[min(COUNT - 1, floor(i) + 1)];
  return { vwap: mix(a.vwap, b.vwap, i % 1), dev: mix(a.dev, b.dev, i % 1) };
}

// Trades done by a fractional bar position.
export function printed(at) {
  if (at <= 0) return 0;
  if (at >= COUNT) return prints.length;
  const b = bars[floor(at)];
  return b.first + (b.last - b.first) * (at % 1);
}
export const overlap = (a, b) => max(0, min(a.high, b.high) - max(a.low, b.low)) / max(1, abs(b.high - b.low));

