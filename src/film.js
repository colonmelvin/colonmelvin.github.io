import { MAJOR, MINOR, TAU, abs, clamp, exp, hill, max, min, mix, sin, sqrt, step, track } from "./math.js";
import { CELL, CLIMB, COUNT, LEG, MARK, RANGE, TRADES, ZONES, bars, crowd, forming, printed, study } from "./session.js";
import { BARS, TICKS } from "./terrain.js";

// One take, in seconds. The camera spends the morning closing in on a single
// decision, and the rest of the film backing away from it: the trade, the day,
// the ground it leaves, the mountain, the stars.
export const LENGTH = 94;
// Then the stars gather into the flower the day began with, and the film stays
// there. Whoever plays it again gets the next day: the sun comes up behind that
// flower, and the other side is in control.
export const END = 104;
export const NIGHT = 85.4;
// Price takes off, and takes off again after the pullback.
export const STRIKES = [41.5, 48.5];
// Stills for visitors who prefer less motion.
export const STILLS = [6.6, 19, 23.8, 32.4, 38.8, 43.8, 47.8, 52.6, 61, 69.6, 76.4, 82.4, 90, END];

const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const palette = (rows) => rows.map(([t, line]) => [t, line.split(" ").flatMap(rgb)]);
const pick = (row, i) => row.slice(i * 3, i * 3 + 3);
const blend = (a, b, f) => a.map((v, i) => mix(v, b[i], f));

const DARK = "050920 0e2145 2b4f6c 070f28 e6eedd 20415d 03070f 34607a",
  DAY = "4798b0 9ccdc2 f6dfa4 6f9a9c fff3bf 88b9ae 0e383e f3e0ae",
  TENSE = "1f3d4d 7f9c93 ffdf94 2c4552 ffe9a8 8fa398 10262c dcc48a",
  STORM = "0f1734 2a3a5e 8c8a52 0a0f26 ffd049 34465f 070d1d 5d6a66",
  CLEAR = "5fadc3 b4dbd2 fbe3a2 5e93a0 fff0b5 8fbfb5 0d3a42 fbeabb",
  DUSK = "2a2250 bb4168 ff9c45 4b2550 ffd9a0 a94f70 150d28 ff9560";
// top, middle, horizon, storm cloud, light, far range, near range, mist
const AIR = palette([
  [0, DARK], [0.9, DARK],
  [3, "0c1636 35466f c97f72 1a2748 ffdca6 3a4a70 0a1428 a57a7c"],
  [5.6, "28527a e09f7c ffd08a 41607a ffe2a0 9a7080 17263a f4c08e"],
  [8.6, "3f86a6 e6c79a ffdc8c 6d9a9a ffefb4 8aa09a 12323c f8d79c"],
  [12, "3f93ad a5d2c4 ffe19a 6d9a9a fff0b8 7db0a6 0d363c f6dda2"],
  [18, DAY], [25, DAY],
  [30.5, "5f96a2 a9c3ae efd990 5a7a7c ffefae 8cad9c 113338 ecd79a"],
  [35.6, TENSE], [40.5, TENSE], [42.1, STORM], [50.4, STORM],
  [52.6, "2a6280 86b3a8 ffdf94 3a5a6a ffedb0 6f9c9a 0b2c34 ffe6a8"],
  [57, CLEAR], [65, CLEAR],
  [70, "5f93ac e9cfa2 ffc77a 8a7f80 ffe2a4 b39684 182a36 ffd193"],
  [75, DUSK], [79.6, DUSK], [84.4, DARK], [LENGTH, DARK],
]);
// buying (moonlight), selling (deep water), edge, bird
const PIGMENT = palette([
  [0, "fff3cf 12363f 12363f fff6d6"], [2.6, "fff3cf 12363f 12363f fff6d6"], [5, "fff3cf 12363f 12363f 1b2a44"],
  [8.6, "fff3cf 12363f 12363f 0e2f3a"], [31, "fff3cf 12363f 12363f 0c2a33"], [36, "fff3cf 12363f 12363f 0a1f28"],
  [41.3, "fff3cf 12363f 12363f 0a1f28"], [42, "fff4d2 5f93cf 0c1024 cdd8ee"], [50.4, "fff4d2 5f93cf 0c1024 cdd8ee"],
  [52.4, "fff3cf 12363f 12363f 0e2f3a"], [66, "fff3cf 12363f 12363f 0e2f3a"], [74, "fff3cf 12363f 12363f 190d2a"],
  [80, "fff3cf 12363f 12363f 190d2a"], [83.6, "fff3cf 12363f 12363f fff6d6"],
]);
// The profile: inside value, outside value, busiest price.
const BOOK = palette([
  [0, "2f86a4 94835a 123a44"], [41, "2f86a4 94835a 123a44"], [42, "7fb2f0 8b7f66 fff6d6"], [50.4, "7fb2f0 8b7f66 fff6d6"],
  [52.6, "2f86a4 a08a55 123a44"], [67, "2f86a4 a08a55 123a44"], [71, "f2a516 6b3514 f2a516"],
]);
// The sunflower: edge, heart, ring, rim, petal root, petal tip.
const FLOWER = palette([[7.2, "2a1006 ffcf4a b5501a ff9d1c c2410a fff3b4"], [8.8, "ffb347 ffcf4a ffd98a ff9d1c c2410a fff3b4"]]);

export function layout(W, H) {
  const tall = W < 700 || W / H < 0.86;
  return {
    W, H, tall,
    head: tall ? { x: 0.5 * W, r: min(0.34 * W, 0.2 * H) } : { x: 0.472 * W, r: min(0.215 * H, 0.2 * W) },
    ring: { x: W / 2, y: (tall ? 0.42 : 0.45) * H, r: tall ? min(0.445 * W, 0.31 * H) : min(0.4 * W, 0.31 * H) },
    shore: (tall ? 0.8 : 0.765) * H,
    // Every climb fills this much of the picture, whatever its size.
    frame: tall ? { x0: 0.03 * W, x1: 0.53 * W, h: 0.25 * H } : { x0: 0.14 * W, x1: 0.5 * W, h: 0.36 * H },
    wide: tall ? 0.94 : 0.8,
  };
}

// Bars printed by each second. It nearly stops where the day turns.
const RUN = [
  [10, 0], [13, 12], [21.6, 46], [22.6, 48.2], [24.3, 49.2], [26.6, 52.6], [28.4, 57], [30.2, 61], [31, 61.9], [32.4, 62.9], [34.4, 66],
  [36, 68.2], [36.6, 68.55], [39.8, 69.8], [40.8, 70.4], [42, 71.4], [44, 73.5], [48, 76.5], [51.5, 81.5], [53.6, 83.6], [57, 89.5], [61.5, 102.5], [66, COUNT],
];
const run = (t) => {
  if (t <= RUN[0][0]) return 0;
  for (let i = 1; i < RUN.length; i++)
    if (t < RUN[i][0]) {
      const [a, va] = RUN[i - 1],
        [b, vb] = RUN[i];
      return mix(va, vb, (t - a) / (b - a));
    }
  return COUNT;
};
export const printing = (t) => (run(t - 0.3) + run(t - 0.15) + run(t) + run(t + 0.15) + run(t + 0.3)) / 5;
// The second a bar position is reached.
export function when(bar) {
  let a = 0,
    b = LENGTH;
  for (let k = 0; k < 30; k++) {
    const m = (a + b) / 2;
    if (printing(m) < bar) a = m;
    else b = m;
  }
  return b;
}
export const PLANTED = TRADES.map((q) => when(q.bar));
export const PULLED = TRADES.map((q) => when(q.out));
export const LEAVES = TRADES.at(-1).marks.map(when);

// The weather over it, from 0 to 1.
export const gale = (t) => track([[33, 0], [36, 0.14], [40.6, 0.24], [41.8, 1], [45.5, 0.82], [47.8, 0.62], [48.8, 1], [51, 0.9], [53.6, 0.2], [56.5, 0]], t);

const bar = (at) => bars[min(bars.length - 1, Math.floor(at))];
// Waves are as high as the last few bars were tall, and like any sea they take
// a while to forget it. They hold off until the day has turned.
const reach = (t) => {
  let sum = 0;
  for (let k = 0; k < 8; k++) {
    const b = bar(printing(t - k * 0.2));
    sum += (b.high - b.low) / 8;
  }
  return sum;
};
const hush = [[10, 0], [15, 0.75], [23, 0.75], [30, 0.1], [34, 0], [41.2, 0], [43, 1], [52, 1], [59, 0]];
const rough = (t) => {
  let most = 0;
  for (let k = 0; k < 14; k++) most = max(most, (reach(t - k * 0.6) - (t < 41 ? 8 : 6)) * exp(-k * 0.6 * (t < 41 ? 0.42 : 0.055)));
  return clamp(most / 9.5) * track(hush, t);
};
// Bars arrive one at a time and water does not. Average each reading over the
// seconds around it, so the sea swells and settles without a flicker.
function settle(read, width) {
  const raw = Float64Array.from({ length: LENGTH * 20 + 2 }, (_, i) => read(i / 20)),
    wide = Math.round(width * 60);
  const table = raw.map((_, i) => {
    let sum = 0,
      all = 0;
    for (let k = -wide; k <= wide; k++) {
      const w = exp(-0.5 * (k / (width * 20)) ** 2);
      sum += w * raw[clamp(i + k, 0, raw.length - 1)];
      all += w;
    }
    return sum / all;
  });
  return (t) => {
    const at = clamp(t, 0, LENGTH) * 20,
      i = Math.floor(at);
    return mix(table[i], table[i + 1], at - i);
  };
}
export const swell = settle(rough, 1.1);
export const close = (t) => forming(min(printing(t), COUNT - 0.01)).close;
const price = settle(close, 0.55),
  perch = settle(close, 0.09);
// The busiest price steps from one row to the next. The line that marks it glides.
const busiest = settle((t) => study[clamp(Math.floor(printing(t)) - 1, 0, MARK.top)].poc, 0.7);
// Backing away, with a breath each time the picture matches itself.
export const AWAY = [73.4, 82.2];
export const octave = (t) => {
  const z = clamp((t - AWAY[0]) / (AWAY[1] - AWAY[0])) * 3;
  return z - (sin(z * TAU) / TAU) * 0.82;
};

// second, bar width, tick height, the price at the middle and where it sits,
// and how far across the newest bar is allowed to get
const views = (rows) => rows.map(([t, ...view]) => [t, view]);
const BROAD = views([
  [10, 0.0078, 0.008, 6, 0.42, 0.6], [20.4, 0.0078, 0.008, 6, 0.42, 0.6], [23.2, 0.0102, 0.0102, 15, 0.41, 0.6], [27, 0.0102, 0.0096, 8, 0.42, 0.6],
  [31, 0.0118, 0.0102, 1, 0.43, 0.6], [35.8, 0.0168, 0.0126, -8, 0.44, 0.58], [40, 0.0168, 0.0126, -7, 0.44, 0.58], [43.8, 0.0146, 0.0086, 12, 0.42, 0.59],
  [48, 0.0136, 0.0074, 17, 0.42, 0.6], [51.5, 0.012, 0.0066, 22, 0.42, 0.61], [56, 0.01, 0.0054, 36, 0.41, 0.64], [61.5, 0.009, 0.004, 51, 0.41, 0.75], [66, 0.0088, 0.0037, 51, 0.41, 0.94],
]);
const NARROW = views([
  [10, 0.0185, 0.0058, 6, 0.46, 0.66], [20.4, 0.0185, 0.0058, 6, 0.46, 0.66], [23.2, 0.023, 0.0068, 15, 0.45, 0.66], [27, 0.023, 0.0064, 8, 0.46, 0.66],
  [31, 0.026, 0.007, 1, 0.47, 0.66], [35.8, 0.036, 0.0086, -8, 0.48, 0.62], [40, 0.036, 0.0086, -7, 0.48, 0.62], [43.8, 0.031, 0.0063, 12, 0.46, 0.63],
  [48, 0.028, 0.0054, 17, 0.46, 0.64], [51.5, 0.0245, 0.0049, 22, 0.46, 0.66], [56, 0.02, 0.0042, 36, 0.45, 0.7], [61.5, 0.015, 0.0033, 51, 0.45, 0.8], [66, 0.0105, 0.0031, 51, 0.45, 0.95],
]);
// A day of selling runs down towards the water, so it is framed a little higher
// and a little wider: how far up, and how much smaller.
const LIFT = [[27, [0, 1]], [31, [0.045, 0.93]], [35.8, [0.085, 0.84]], [43.8, [0.085, 0.84]], [48, [0.075, 0.86]], [51.5, [0.055, 0.9]], [56.5, [0, 1]]];
// Where the picture is taken from, as the place on it of the day's low and the
// size of one bar and one tick.
function camera(t, L, dir) {
  const { W, H, tall, frame } = L,
    [bw, scale, middle, level, live] = track(tall ? NARROW : BROAD, t),
    [up, less] = dir > 0 ? [0, 1] : track(LIFT, t),
    th = scale * less,
    y = level - up * (tall ? 0.6 : 1),
    left = tall ? 0.17 : 0.2,
    spill = printing(t) - (live - left) / bw,
    first = (spill + sqrt(spill * spill + 9)) / 2 - 1.5 / (1 + abs(spill));
  const near = { x: (left + (CLIMB.from - first) * bw) * W, y: (y - (LEG.low - middle) * dir * th) * H, bw: bw * W, th: th * H };
  const z = octave(t),
    base = L.shore + 4,
    far = {
      x: dir > 0 ? frame.x0 : frame.x1,
      y: dir > 0 ? base : base - frame.h,
      bw: ((frame.x1 - frame.x0) / (CLIMB.to - CLIMB.from)) * MINOR ** z,
      th: (frame.h / (LEG.top - LEG.low)) * MAJOR ** z,
    },
    f = step(66.4, 72.6, t);
  return {
    bar: CLIMB.from, tick: LEG.low, edge: left * W * (1 - f) - f * 40, z,
    x: mix(near.x, far.x, f), y: mix(near.y, far.y, f), bw: near.bw ** (1 - f) * far.bw ** f, th: near.th ** (1 - f) * far.th ** f,
  };
}
// The mountain under a camera: which part of it is on the screen, and its size.
function mountain(cam, L, dir) {
  const from = dir > 0 ? 0 : 0.5,
    at = (x) => from + (x - cam.x) / cam.bw / BARS,
    size = TICKS * cam.th;
  return { span: [at(0), at(L.W)], size, base: dir > 0 ? cam.y : cam.y + size };
}

// The flock when it is free: across, down, size, how folded it is.
const FREE = [
  [0, [0.66, 0.3, 0.12, 0.8]], [7, [0.7, 0.3, 0.14, 1]], [9.6, [0.8, 0.24, 0.16, 1.05]], [12.5, [0.79, 0.24, 0.15, 1]], [21, [0.8, 0.24, 0.13, 0.9]],
  [31, [0.8, 0.4, 0.12, 0.85]], [36, [0.81, 0.36, 0.135, 0.95]], [41, [0.81, 0.36, 0.14, 1]], [43, [0.8, 0.3, 0.165, 1.15]], [47, [0.8, 0.3, 0.14, 0.9]],
  [51.5, [0.79, 0.2, 0.17, 1.1]], [56, [0.6, 0.18, 0.16, 1.05]], [61, [0.42, 0.18, 0.145, 0.95]], [66, [0.38, 0.18, 0.14, 0.95]], [72, [0.5, 0.2, 0.16, 1.05]],
  [78, [0.62, 0.22, 0.17, 1.1]], [84, [0.66, 0.3, 0.2, 1]], [LENGTH, [0.66, 0.3, 0.12, 0.8]],
];
// It keeps to the open side of the chart, which is the other one when price falls.
const OPEN = { 56: [0.76, 0.21, 0.16, 1.05], 61: [0.77, 0.2, 0.145, 0.95], 66: [0.7, 0.19, 0.14, 0.95] };
const FREE_DOWN = FREE.map(([t, at]) => [t, OPEN[t] || at]);

// `kept` is true for every day but the first, whose flower was not there the
// night before. `rest` is how far in the last picture is breathing.
export function film(t, L, { dir, open, breath, kept = false, rest = 0 }) {
  const { W, H, tall, shore } = L;
  const air = track(AIR, t),
    ink = track(PIGMENT, t),
    book = track(BOOK, t),
    petals = track(FLOWER, t),
    at = printing(t),
    cam = camera(t, L, dir),
    // On the horizon until this day has made its own: the day before.
    eve = t < 64 ? -dir : dir;
  const under = (1 - dir) / 2;
  const storm = gale(t);
  const night = t < 40 ? 1 - step(0.9, 4.4, t) : step(81.4, 85, t);
  const chop = swell(t);
  const X = (b) => cam.x + (b - cam.bar) * cam.bw,
    Y = (v) => cam.y - (v - cam.tick) * dir * cam.th;

  // The tide goes with price.
  const tide = (price(t) - track([[36, 4], [52, 20], [62, 51]], t)) * dir * 0.0007 * H * hill(11, 14, 58, 65, t);
  const sea = shore - tide;

  // One light. The flower was in front of it when it came up.
  const R = tall ? 0.062 * H : 0.082 * H,
    head = { x: L.head.x, y: track([[0, tall ? 0.43 : 0.47], [5.4, tall ? 0.4 : 0.43], [10, tall ? 0.38 : 0.4], [40, tall ? 0.43 : 0.47]], t) * H, r: L.head.r * (1 + 0.045 * rest) };
  const w = (x, y, r) => [x * W, y * H, r * R],
    rays = (t) => [head.x, head.y, head.r * mix(0.98, 0.55, step(8.6, 11.6, t))];
  const sun = t < 2.4 || t > 81
    ? track([[0, w(0.75, 0.14, 0.6)], [2.4, w(0.752, 0.13, 0.6)], [81, w(0.735, 0.66, 0.66)], [85, w(0.74, 0.2, 0.6)], [LENGTH, w(0.75, 0.14, 0.6)]], t)
    : t < 11.6
      ? rays(t).map((v, i) => mix(v, w(tall ? 0.3 : 0.36, 0.2, 0.86)[i], step(9.4, 11.6, t)))
      : track([[11.6, w(tall ? 0.3 : 0.36, 0.2, 0.86)], [20, w(0.29, 0.15, 0.72)], [34, w(0.32, 0.14, 0.66)], [50, w(0.4, 0.2, 0.8)], [58, w(0.3, 0.17, 0.76)], [66, w(0.34, 0.18, 0.8)], [71.4, w(0.56, 0.36, 1.05)], [76.4, w(0.665, 0.6, 1.3)], [80.8, w(0.7, 0.9, 1.4)]], t);
  const disc = t < 2.4 || t > 81 ? (t < 40 ? 1 - step(0.6, 2.2, t) : step(82, 83.6, t)) : t < 20 ? step(7, 7.5, t) : 1 - max(step(0.1, 0.42, storm), step(80, 81, t));
  const glow = track([[0, 0.5], [2, 0.05], [2.4, 0], [6, 1.15], [9, 1.1], [14, 0.6], [32, 0.5], [40, 0.3], [42, 0.15], [51, 0.35], [53, 1.1], [58, 0.65], [68, 0.7], [75, 1], [79.6, 0.8], [81, 0], [84, 0.5]], t);

  // Ranges, far to near. They sink while the day is on, and come back with dusk.
  const rise = track([[0, 1], [6, 0.96], [12, 0.46], [36, 0.42], [41, 0.28], [55, 0.34], [66, 0.42], [73, 1]], t),
    drop = (1 - rise) * 0.3 * H;
  const u = tall ? 0.55 : 1,
    k = tall ? 0.7 : 1,
    peak = mountain(t < 40 ? camera(AWAY[1], L, -dir) : cam, L, t < 40 ? -dir : dir),
    seen = t < 40 ? 1 - step(10.4, 13.6, t) : step(74, 77, t);
  // How tall today's ground stands, and how far off it is by now.
  const ground = { tall: (tall ? 0.68 : 1) * track([[0, 0.135], [7, 0.115], [14, 0.07], [57, 0.05], [63, 0], [66, 0], [66.1, 0.255], [73.4, 0.255], [82.2, 0.15], [86, 0.135]], t), size: t < 60 ? 0.62 : mix(1, 0.62, cam.z / 3) };
  const plot = (side) => ({ layer: [shore + 4, ground.tall * H, 7, eve === side ? (t < 66 ? 1 - step(58, 63, t) : step(70.4, 72.6, t)) : 0], view: [(0.8 / 3 / L.wide) / ground.size, 0, 0.86, 3.4] });
  const hills = [
    { layer: [shore + 4 + drop * 0.55, 0.3 * k * H, 0, 1], view: [0.7 * u, 0.02, 0, 3] },
    { layer: [shore + 4 + drop * 0.7, 0.23 * k * H, 0, 1], view: [0.8 * u, -0.05, 0.2, 3] },
    { layer: [peak.base + (t < 40 ? drop * 1.1 : 0), peak.size, t < 40 ? 4 : 4 * step(2, 3, cam.z), seen], view: [1, 0, 0.42, 3] },
    plot(1),
    plot(-1),
  ];

  // The flock is the crowd. While the market is open it flies on the price
  // scale, beside price: with it, or not.
  const free = dir > 0 ? FREE : FREE_DOWN,
    loose = 1 - hill(10.8, 13, 51.5, 56, t),
    size = track(free, t)[2] * H * (tall ? mix(0.46, 0.6, loose) : 1);
  const flockAt = (s) => {
    const [x, y] = track(free, s);
    return [(x + (tall ? 0.06 * (1 - loose) : 0)) * W, mix(clamp(Y(crowd(printing(s))), 0.13 * H, 0.61 * H), y * H, loose)];
  };

  // One of them is gold. It plants three seeds, and this is where it goes.
  const [one, two, three] = TRADES,
    [in1, in2, in3] = PLANTED,
    [out1, out2, out3] = PULLED;
  const soar = (s) => {
      const [x, y] = flockAt(s);
      return [x - size * (1.62 + 0.07 * sin(s * 0.9)), y + size * (0.34 + 0.14 * sin(s * 1.3 + 1))];
    },
    ride = (s) => [X(printing(s)) + 1.2 * cam.bw + 0.01 * W, Y(perch(s))],
    crown = [X(three.x), Y(three.aim)],
    // On top of the flower, not in it.
    seat = (three.risk * cam.th * 0.31 * 1.78 + 0.008 * H),
    was = t < 40 ? camera(AWAY[1], L, -dir) : cam,
    spark = [was.x + (three.x - was.bar) * was.bw, was.y - (three.aim - was.tick) * (t < 40 ? -dir : dir) * was.th];
  const legs = [
    [-2, -1, () => spark],
    [0.7, 2.2, () => [head.x, head.y]],
    [8.8, 10.8, soar],
    [in1 - 1.1, in1, ride],
    [out1, out1 + 1, () => [X(one.out) + 1.2 * cam.bw + 0.035 * W, min(Y(one.stop) + 0.15 * H, sea - 0.06 * H)]],
    [out1 + 1.1, out1 + 2.8, soar],
    [in2 - 1, in2, ride],
    [out2, out2 + 1.2, (s) => [X(two.out) + 0.105 * W + 0.012 * W * sin(s * 1.1), sea - (0.045 + 0.008 * sin(s * 2.1)) * H]],
    [in3 - 1.1, in3, ride],
    [out3 + 0.1, out3 + 1.5, () => [crown[0], crown[1] - seat]],
    [out3 + 3.4, out3 + 5.4, soar],
    [66.6, 69, () => crown],
  ];
  const oneAt = (s) => {
    let p = [0, 0];
    for (const [a, b, place] of legs) {
      const f = step(a, b, s);
      if (f > 0) p = f < 1 ? blend(p, place(s), f) : place(s);
    }
    return p;
  };
  const here = oneAt(t),
    then = oneAt(t - 0.05),
    falling = max(hill(out1, out1 + 0.1, out1 + 0.7, out1 + 1.1, t), hill(out2, out2 + 0.1, out2 + 0.8, out2 + 1.2, t));

  let flash = 0,
    bolt = null;
  STRIKES.forEach((start, i) => {
    const q = t - start;
    if (q < 0 || q > 0.9) return;
    const glow = exp(-q * 7) + (q > 0.13 ? 0.7 * exp(-(q - 0.13) * 6) : 0);
    flash = glow;
    bolt = { i, glow: min(1, glow * 1.5) * (1 - step(0.55, 0.9, q)), grow: clamp(q / 0.07) };
  });

  const top = pick(air, 0),
    middle = pick(air, 1),
    low = blend(pick(air, 2), [0.42, 0.17, 0.17], storm * under * 0.9 * step(40.8, 43, t)),
    dark = pick(air, 6);
  const shot = {
    t, dir, open, breath, at, storm, night, chop, camera: cam, head, hills, flash, bolt, ground, eve, span: peak.span, ridge: peak,
    flock: { path: Array.from({ length: 13 }, (_, i) => flockAt(t - i * 0.1)), size, fold: track(free, t)[3] },
    one: { x: here[0], y: here[1], dx: here[0] - then[0], dy: here[1] - then[1], falling, perched: hill(out3 + 1.1, out3 + 1.6, out3 + 3.3, out3 + 3.7, t), bird: hill(8.7, 9.1, 74.6, 76.4, t), seed: t < 40 ? step(1.2, 2.2, t) : 0, size: t < 40 ? step(8.8, 10.2, t) : 1 - 0.75 * step(66.6, 74, t) },
    trail: t > 9.4 && t < 70 ? Array.from({ length: 18 }, (_, i) => oneAt(max(9.2, t - i * 0.075))) : [],
    sun: { x: sun[0], y: sun[1], r: sun[2] },
    sky: { uTop: top, uMid: middle, uLow: low, uCloud: pick(air, 3), uSunCol: pick(air, 4), uHorizon: (sea / H) * 1.02, uStorm: storm, uNight: night, uFlash: flash, uDisc: disc * (1 - open), uGlow: glow * mix(1, disc, t < 12 ? 0 : 0.5) * (1 - 0.85 * open) },
    air: { far: pick(air, 5), near: dark, mist: pick(air, 7) },
    sea: { uSea: sea, uSwell: chop, uDisc: (t < 12 ? max(disc, 0.85 * step(3, 6.4, t)) : disc) * (1 - open), uDeep: blend(dark, top, 0.3), uShallow: blend(blend(middle, low, 0.3), top, 0.25), uFoam: blend(blend(middle, [1, 1, 0.94], 0.62), pick(air, 4), 0.18) },
    line: sea,
    mirror: 0.34 * (1 - clamp(chop * 2.6)) * (1 - 0.6 * night) * (1 - 0.7 * open) * (1 - 0.8 * hill(2.4, 4, 8, 10, t)),
    ink: { up: pick(ink, 0), down: pick(ink, 1), edge: pick(ink, 2), bird: pick(ink, 3), value: pick(book, 0), rest: pick(book, 1), most: pick(book, 2) },
    petals: { edge: pick(petals, 0), heart: pick(petals, 1), ring: pick(petals, 2), rim: pick(petals, 3), root: pick(petals, 4), tip: pick(petals, 5) },
    haze: track([[0, 0.9], [36, 0.7], [42, 0.45], [55, 0.8], [75, 0.95], [86, 0.8], [LENGTH, 0.9]], t),
    // Trades in flight: the more hurry, the more of them in the air at once.
    window: track([[10, 40], [34, 30], [41, 28], [43, 62], [51, 62], [56, 46]], t),
    // Most of a bar's crowd is on its way before the bar is.
    early: track([[10, 0], [12, 30], [34, 22], [41, 20], [43, 50], [51, 50], [56, 40]], t),
    // Once a bar is done its trades cross to the profile.
    filed: at + 9 * step(64.8, 67.4, t),
    // The trapped, on their way out: first the buyers above, later the sellers below.
    ahead: [track([[24.4, 0], [26.8, 1]], t), track([[40.9, 0], [43.8, 1]], t)],
    now: close(t),
    // Everything a trader would have on the screen.
    chart: hill(12.4, 15.4, 64.8, 66.8, t),
    candles: 1 - step(65.8, 67.6, t),
    poc: { on: hill(15.5, 17.5, 66, 67.8, t), tick: busiest(t) * CELL, next: step(60.5, 62.5, t) },
    zones: [
      { at: ZONES.low, from: 31, on: hill(18.4, 20.4, 44, 47, t), side: dir > 0 ? 1 : 0 },
      // Sellers defend the range high until it breaks. Then buyers do.
      { at: ZONES.high, from: 21, on: hill(15.8, 18, 57.5, 60.5, t), side: dir > 0 ? step(50, 51.4, t) : 1 - step(50, 51.4, t) },
      { at: ZONES.next, from: 0, on: hill(43.4, 45.4, 54, 57, t), side: dir > 0 ? 0 : 1 },
    ],
    heat: [0.6 * hill(23.2, 24.6, 26, 27.4, t), hill(35.6, 37.4, 41, 42.8, t)],
    // Price and the crowd part ways.
    parting: { on: hill(37.1, 37.7, 40.9, 41.9, t), draw: step(37.1, 39, t) },
    ladders: [
      { from: LEG.low, to: LEG.spring, bars: [MARK.fail, MARK.first - 2.4], hit: MARK.rest + 0.5, on: hill(44.4, 45.4, 48.6, 49.8, t), draw: clamp((t - 44.4) / 2.4), touch: step(47.3, 48, t) },
      { from: LEG.low, to: LEG.high, bars: [MARK.fail, MARK.hold + 6], hit: MARK.hold + 0.5, on: 0.8 * hill(54, 55, 57.6, 58.8, t), draw: clamp((t - 54) / 2.4), touch: step(56.4, 57.1, t) },
    ],
    fallen: step(67.6, 71.6, t),
    dusk: { on: step(70.8, 75, t), lit: step(75, 78.6, t), gone: step(72.4, 75.4, t) },
    // The day's own line, and the longer one it turns out to be part of.
    line_: { on: hill(65.8, 67.8, 82.6, 84.6, t), more: hill(73.4, 74.6, 77.5, 81, t), z: cam.z, measure: hill(73, 74.4, 82.8, 84, t) },
    stars: { on: t > 40 ? step(82.6, 84.4, t) : 1 - step(1.4, 3, t), lift: step(83, 86, t), bend: t > 40 ? step(87.2, 91.8, t) : 1, arc: t > 40 ? step(91, 92.4, t) : 1, turns: t > 40 ? max(0, t - 91.8) * 2.4 : kept ? 99 : 5.3 + t * 5,
      // The flower the stars make: how far its petals are out, and its light.
      petals: t > 40 ? clamp((t - 98) / 4.6) : +kept, lines: t > 40 ? 1 : kept ? 1 - step(4.9, 6.3, t) : 0, glow: t > 40 ? step(97, 102, t) : kept ? 1 - step(0.8, 3.4, t) : 0 },
    planted: t < 11.5 || t >= LENGTH,
    // How long the stars have been going in: at first light, or at the end.
    dawn: t < 40 ? max(0, t - 0.5) : t >= LENGTH ? max(0, t - LENGTH - 0.4) * 0.78 : 99,
    kept, rest,
    starry: t >= LENGTH ? 1 : kept ? 1 - step(0.6, 4.4, t) : 0,
    bloom: hill(4.3, 6.3, 7.8, 9.8, t),
    cushion: 0.96 * step(2.8, 4.8, t) * (1 - step(7.2, 9.4, t)),
    families: [hill(5.3, 5.9, 6.1, 6.5, t), hill(5.9, 6.6, 6.9, 7.3, t)],
    leaving: t > 6.9 && t < 40 ? (t - 6.9) * 1.2 : 0,
    lights: t > 80 && t < LENGTH ? (t - 82) * 1.5 : -1,
    range: RANGE,
  };
  // At the close the last few in the air come down too.
  shot.trades = printed(at) + shot.early + shot.window * step(65.4, 67, t);
  return shot;
}
