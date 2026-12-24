import { abs, clamp, exp, floor, hash, max, min, mix, random, round, sqrt } from "./math.js";
// One drawn session, in ticks. It is built the way a real one is: a price path
// with volume on it. Candles, VWAP, its deviations, the profile, value and the
// point of control are all worked out from that path, never placed by hand.
//
// Its anatomy was measured on real days when a break failed. The morning makes
// a range. A look above it fails. Later a look below it fails too: the bars
// there stall, then one wide bar takes it all back, and the day runs about
// three times the size of the range.
//
// The climb is one shape at every size, in whole ticks: up 89, back 34, up 89,
// for 144 in all. Each 89 is itself 55 up, 21 back and 55 up. The bars it takes
// go 5, 3, 5, then 8, then 5, 3, 5. So every pullback gives .382 back.
export const SEEDS = 2584;
export const COUNT = 144;
export const LEG = { low: -21, spring: 34, rest: 13, high: 68, pullback: 34, top: 123 };
export const RANGE = { low: -18, high: 31 };
// `peek` looks above the range and `fail` below it. `dip` is the last low the
// crowd makes with price. Then the drive, its rest, the end of the first push,
// the pullback that holds, and the top.
export const MARK = { peek: 48, coil: 54, dip: 62, fail: 68, drive: 70, spring: 73, rest: 76, first: 81, hold: 89, top: 102 };
// When the climb starts and ends, in bars. 34 of them.
export const CLIMB = { from: 68.5, to: 102.5 };
// Where support and resistance sit: the lower edge, the upper one, and the next
// one up, which is as far as the plan goes.
export const ZONES = { low: [-20, -4], high: [22, 34], next: [68, 82] };

const pivots = [
  [0, 4], [1.4, 13], [3, 8], [6, 23], [9, 11], [13, -8], [16, 4], [19, 15], [22.5, 28], [26, 17], [28, 21], [33, -14],
  [36, 2], [38, 11], [41, -2], [44, 13], [46.2, 22], [47, 24], [48, 29], [48.6, 34], [49, 27], [50, 23], [51, 22], [52, 19], [52.6, 12], [54, 7],
  [56, 12], [58, 4], [60, 7], [61, 0], [62, -9], [62.6, -13], [63, -10], [64, -4], [65.4, 3], [66, 0], [67, -9], [68, -15],
  [68.5, -19], [69, -13], [69.5, -16], [70, -13], [71, 9], [72, 18], [73, 30], [73.5, 33], [74, 28], [75, 22], [76, 16], [76.5, 14], [77, 19],
  [78, 33], [79, 43], [80, 55], [81, 65], [81.5, 67], [82, 62], [84, 52], [85, 55], [86.5, 46], [88, 38], [89.5, 35], [90, 38], [91.5, 58], [93, 78],
  [94.5, 89], [95.6, 80], [97.5, 68], [98.6, 77], [100, 97], [101.5, 114], [102.5, 121], [104, 113], [107, 103], [110, 114], [113, 104], [117, 116],
  [121, 105], [125, 113], [129, 104], [133, 111], [137, 105], [141, 110], [144, 108],
];
const STEPS = 16;
const phase = (b) => (b < 47 ? 0 : b < 54 ? 1 : b < 67 ? 2 : b < 70 ? 3 : b < 74 ? 4 : b < 77 ? 5 : b < 82 ? 4 : b < 90 ? 6 : b < 103 ? 4 : 7);
const wander = [3.2, 1.7, 1.8, 1.4, 1.9, 1.5, 1.8, 2.2];
export const path = [];
{
  const roll = random(12001),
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
    if (b < 48) v = clamp(v, RANGE.low + 1, RANGE.high);
    else if (b < 50) v = min(v, 35);
    else if (b < 61) v = clamp(v, RANGE.low + 6, RANGE.high - 2);
    else if (b < 68) v = clamp(v, b < 66 ? -13 : RANGE.low + 1, 6);
    else if (b < 70) v = clamp(v, LEG.low + 1, -9);
    else if (b < 75) v = clamp(v, LEG.low + 2, LEG.spring - 1);
    else if (b < 81.5) v = clamp(v, LEG.rest + 1, LEG.high - 1);
    else if (b < 90) v = clamp(v, LEG.pullback + 1, LEG.high - 1);
    else v = min(v, LEG.top - 1);
    if (b > 104) v = max(v, 98);
    path.push(round(v));
  }
  const pin = (b, v) => (path[round(b * STEPS)] = v);
  pin(22.6, RANGE.high);
  pin(33.3, RANGE.low);
  pin(MARK.peek + 0.6, 36);
  pin(MARK.dip + 0.6, -14);
  pin(MARK.fail + 0.5, LEG.low);
  pin(MARK.spring + 0.5, LEG.spring);
  pin(MARK.rest + 0.5, LEG.rest);
  pin(MARK.first + 0.5, LEG.high);
  pin(MARK.hold + 0.5, LEG.pullback);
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

// Three trades. He chases the first one, and he is early on the second: the
// right place, and the stop goes at the low of the day. The third is the same
// idea once the crowd has stopped selling. It risks one to make four, and
// nothing is moved until it gets there.
const first = (from, test) => {
  let k = round(from * STEPS);
  while (k < path.length - 1 && !test(path[k])) k++;
  return k / STEPS;
};
export const TRADES = [
  { from: 48, entry: 33, stop: 17, aim: 65, above: true },
  { from: 60.5, entry: -4, stop: -20, aim: 28, above: false },
  { from: MARK.drive, entry: -8, stop: -27, aim: LEG.high, above: true },
].map(({ from, entry, stop, aim, above }) => {
  const bar = first(from, (v) => (above ? v >= entry : v <= entry)),
    out = first(bar, (v) => v <= stop || v >= aim),
    paid = path[out * STEPS] >= aim;
  const risk = entry - stop,
    r = paid ? (aim - entry) / risk : -1;
  // When it was first worth one R, two, and so on.
  const marks = Array.from({ length: max(0, floor(r)) }, (_, n) => first(bar, (v) => v >= entry + (n + 1) * risk));
  return { bar, x: floor(bar), out, entry, stop, aim, paid, risk, r, marks };
});

// How busy each bar was. Quiet in the coil and in every pullback, loud when
// somebody is wrong.
const pace = [1, 1, 0.5, 1.7, 2.1, 0.8, 0.75, 0.8];
export const volume = bars.map((b, i) => {
  const lift = i < 8 ? 1.6 - i * 0.07 : i === MARK.peek ? 1.7 : i === MARK.fail ? 2.6 : i === MARK.fail + 1 ? 0.7 : i === MARK.top ? 1.4 : i > 82 && i < 90 ? 1.2 - (i - 82) * 0.07 : 1;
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
      // Bought above the range, or sold below it, where there was nobody left.
      const trap = bar >= MARK.peek && bar < MARK.peek + 2 && tick > RANGE.high - 2 ? 1 : bar >= MARK.fail - 1 && bar < MARK.drive && tick < RANGE.low + 4 ? 2 : 0;
      const rising = path[s + 1] === path[s] ? b.up : path[s + 1] > path[s];
      prints.push({ bar, u, tick, row: round(tick / CELL), col: hash(i * 5 + 11) - 0.5, buy: trap ? trap === 1 : hash(i * 7 + 3) < 0.86 === rising, trap });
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
    if (low <= min(...keys) || (up >= down && high < max(...keys))) held += up, (high += 2);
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
export const later = value(MARK.top - 6, COUNT);
export function reading(at) {
  const i = clamp(at - 1, 0, COUNT - 1),
    a = study[floor(i)],
    b = study[min(COUNT - 1, floor(i) + 1)];
  return { vwap: mix(a.vwap, b.vwap, i % 1), dev: mix(a.dev, b.dev, i % 1) };
}

// Where the crowd is leaning, on the same scale as price. It follows price
// nearly everywhere. It does not follow it out of the range, either time: at
// the first low below the edge it goes down too, at the second it is higher.
const smoothed = Array.from({ length: COUNT * 2 + 1 }, (_, i) => {
  let sum = 0,
    all = 0;
  for (let k = -64; k <= 64; k += 2) {
    const w = exp(-0.5 * (k / 22) ** 2);
    sum += w * path[clamp(i * 8 + k, 0, path.length - 1)];
    all += w;
  }
  return sum / all;
});
const lean = [[0, 0], [43, 0], [48.6, -20], [52.5, -4], [56, 0], [60, -1], [62.6, -6], [65.2, 11], [68.3, 9], [70, 13], [73.5, 9], [76.5, 14], [81.5, 8], [90, 6], [103, 0], [COUNT, 0]];
export function crowd(at) {
  const b = clamp(at, 0, COUNT),
    i = min(COUNT * 2 - 1, floor(b * 2));
  let k = 1;
  while (lean[k][0] < b) k++;
  const [a, va] = lean[k - 1],
    [c, vc] = lean[k],
    f = (b - a) / (c - a);
  return mix(smoothed[i], smoothed[i + 1], b * 2 - i) + mix(va, vc, f * f * (3 - 2 * f));
}

// Trades done by a fractional bar position.
export function printed(at) {
  if (at <= 0) return 0;
  if (at >= COUNT) return prints.length;
  const b = bars[floor(at)];
  return b.first + (b.last - b.first) * (at % 1);
}
export const overlap = (a, b) => max(0, min(a.high, b.high) - max(a.low, b.low)) / max(1, abs(b.high - b.low));
