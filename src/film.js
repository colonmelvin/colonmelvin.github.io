import { TAU, MINOR, MAJOR, SEEDS_LOG, abs, clamp, exp, sqrt, hill, max, min, mix, pow, sin, step, track } from "./math.js";
import { CELL, LEG, MARK, bars, printed, study, forming } from "./session.js";

// One take, in seconds. The day runs from the last stars to the next ones, then
// starts again with the other side in control.
export const LENGTH = 108;
export const NIGHT = 103.5;
// The breakout and the second push, each with its own bolt.
export const STRIKES = [33.4, 43.9];
// Stills for visitors who prefer less motion.
export const STILLS = [6.5, 21, 32.4, 36.6, 43.3, 50.2, 55.6, 60.8, 66.4, 78.4, 89, 96.2, 103.5];

const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const palette = (rows) => rows.map(([t, line]) => [t, line.split(" ").flatMap(rgb)]);
const pick = (row, i) => row.slice(i * 3, i * 3 + 3);
const blend = (a, b, f) => a.map((v, i) => mix(v, b[i], f));

const EARLY = "0c1636 35466f e8926b 1a2748 ffdca6 3a4a70 0a1428 c08a7c",
  NOON = "6fb9c6 c3e3d1 fdeab0 7ba4a2 fff3bf a3cbbb 0f3b40 fff0c4",
  STORM = "0f1734 2a3a5e 8c8a52 0a0f26 ffd049 34465f 070d1d 5d6a66",
  CLEAR = "5fadc3 b4dbd2 fbe3a2 5e93a0 fff0b5 8fbfb5 0d3a42 fbeabb",
  GOLD = "ffc220 ffc220 ffc220 ffc220 ffc220 f5ae10 b8650a ffc220",
  DUSK = "2a2250 bb4168 ff9c45 4b2550 ffd9a0 a94f70 150d28 ff9560",
  DARK = "050920 0e2145 2b4f6c 070f28 e6eedd 20415d 03070f 34607a";
// top, middle, horizon, storm cloud, light, far range, near range, mist
const AIR = palette([
  [0, EARLY], [1.5, EARLY],
  [7, "3d95ad a6d5c2 ffdc7d 6d9a9a ffefa8 74aaa1 0b3438 f3dc9c"],
  [13, NOON], [23, NOON],
  [28, "8fa9a2 bfc6a4 ead587 5a706c ffe689 98a88d 14302f e8d796"],
  [32.4, "55707a 98a08a d8bd62 22343f ffe070 6f8174 0d2024 bfae74"],
  [34, STORM], [49, STORM], [55, CLEAR], [66.5, CLEAR], [69, GOLD],
  [91, "ffb80f ffb30f ffa814 e08a20 ffd45a e88a1c 3a1420 ffb640"],
  [94, DUSK], [97.5, DUSK], [101.5, DARK], [105, DARK], [LENGTH, EARLY],
]);
// buying (moonlight), selling (deep water), edge, head middle, head ring, head rim, petal root, petal tip, bird
const PIGMENT = palette([
  [0, "ffc21f 4b1c0c 2a1006 b9983a 6b3012 f2a31c d4700a ffd035 fff6d6"],
  [3, "fff3cf 12363f 12363f b9983a 6b3012 f2a31c d4700a ffd035 1b3550"],
  [8, "fff3cf 12363f 12363f b9983a 6b3012 f2a31c d4700a ffd035 0f3a42"],
  [31.5, "fff3cf 12363f 12363f b9983a 6b3012 f2a31c d4700a ffd035 0f2a30"],
  [33.8, "fff4d2 5f93cf 0c1024 b9983a 6b3012 f2a31c d4700a ffd035 f4d98a"],
  [49.5, "fff4d2 5f93cf 0c1024 b9983a 6b3012 f2a31c d4700a ffd035 f4d98a"],
  [54.5, "fff3cf 12363f 12363f b9983a 6b3012 f2a31c d4700a ffd035 0f3a42"],
  [66.5, "fff3cf 12363f 12363f b9983a 6b3012 f2a31c d4700a ffd035 0f3a42"],
  [69, "a83a0a 35140a 2a1006 ffcf4a b5501a ff9d1c c2410a fff3b4 2a1006"],
  [91, "a83a0a 35140a 2a1006 ffcf4a b5501a ff9d1c c2410a fff3b4 2a1006"],
  [94, "ffcf6a 8a2540 5c1734 fff0b8 ffc14d ff8b32 d63a34 ffb352 1c0f2e"],
  [98, "ffcf6a 8a2540 5c1734 fff0b8 ffc14d ff8b32 d63a34 ffb352 1c0f2e"],
  [101, "fff6d6 c9d6cf 23385a fffbe6 f1ecca c3d3cd 3b5578 9fb9c4 fff6d6"],
]);

// The profile: inside value, outside value, busiest price.
const BOOK = palette([
  [0, "2f7f9c 8f7a4c c93d0a"], [31.5, "2f7f9c 8f7a4c c93d0a"], [33.8, "7fb2f0 8b7f66 fff6d6"], [49.5, "7fb2f0 8b7f66 fff6d6"],
  [54.5, "2a7a98 a98645 c93d0a"], [61, "2a7a98 a98645 c93d0a"], [65.5, "f2a516 6b3514 f2a516"], [68, "8a3a0c 35140a 8a3a0c"],
]);

export function layout(W, H) {
  const tall = W < 700 || W / H < 0.86;
  const head = tall ? { x: 0.5 * W, y: 0.45 * H, r: min(0.36 * W, 0.24 * H) } : { x: 0.5 * W, y: 0.49 * H, r: min(0.3 * H, 0.22 * W) };
  const ring = { x: W / 2, y: (tall ? 0.42 : 0.45) * H, r: tall ? min(0.445 * W, 0.31 * H) : min(0.4 * W, 0.31 * H) };
  return { W, H, tall, head, ring };
}

// Bars printed by each second. Straight runs, so price never stops to breathe
// except where the market did.
const RUN = [
  [6.6, 0], [10, 8], [23, 54], [28.4, 66.6], [31.2, 68.9], [33.4, 70],
  [37.2, 77], [43.9, 87], [48.6, 96], [57.4, 128],
];
export function printing(t) {
  if (t <= RUN[0][0]) return 0;
  for (let i = 1; i < RUN.length; i++)
    if (t < RUN[i][0]) {
      const [a, va] = RUN[i - 1],
        [b, vb] = RUN[i];
      return mix(va, vb, (t - a) / (b - a));
    }
  return bars.length;
}
const bar = (at) => bars[min(bars.length - 1, Math.floor(at))];
// Waves are as high as the last few bars were tall, and like any sea they take
// a while to forget it.
const reach = (t) => {
  let sum = 0;
  for (let k = 0; k < 8; k++) {
    const b = bar(printing(t - k * 0.2));
    sum += (b.high - b.low) / 8;
  }
  return sum;
};
const rough = (t) => {
  let most = 0;
  for (let k = 0; k < 14; k++) most = max(most, (reach(t - k * 0.6) - (t < 33 ? 8.5 : 6.5)) * exp(-k * 0.6 * (t < 33 ? 0.42 : 0.055)));
  return clamp(most / 9.5) * step(6, 10, t) * (1 - step(52, 59, t));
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
const price = settle((t) => bar(printing(t)).close, 0.55);
// The busiest price steps from one row to the next. The line that marks it glides.
const busiest = settle((t) => study[clamp(Math.floor(printing(t)) - 1, 0, MARK.top)].poc, 0.7);
// Zooming out, with a breath each time the picture matches itself.
export const octave = (t) => {
  const z = clamp((t - 84) / 6.6) * 3;
  return z - (sin(z * TAU) / TAU) * 0.82;
};

export function film(t, L, { dir, open, breath }) {
  const { W, H, tall, head } = L;
  const air = track(AIR, t),
    ink = track(PIGMENT, t),
    book = track(BOOK, t);
  const under = (1 - dir) / 2;
  const at = printing(t);
  const storm = track([[29.5, 0], [32.6, 0.32], [33.7, 1], [37, 0.86], [41, 0.5], [43.4, 0.62], [44.2, 1], [48, 0.86], [55.5, 0]], t);
  const flat = hill(66.6, 68.8, 91.6, 93.8, t);
  const night = t < 50 ? 1 - step(0.6, 4.5, t) : step(97.6, 101.6, t);
  const chop = swell(t);

  // The camera backs away when price leaves, and again when the day is done.
  const mid = (LEG.low + LEG.top) / 2;
  const near = tall ? { left: 0.2, right: 0.86, y: 0.455, bw: 0.0205, th: 0.0056 } : { left: 0.2, right: 0.86, y: 0.475, bw: 0.0093, th: 0.0082 };
  const wide = tall ? { left: 0.2, right: 0.84, y: 0.415, bw: 0.0135, th: 0.0036 } : { left: 0.2, right: 0.86, y: 0.41, bw: 0.0068, th: 0.0045 };
  const all = tall ? { left: 0.2, right: 0.96, y: 0.415, bw: 0.0059, th: 0.0035 } : { left: 0.2, right: 0.96, y: 0.41, bw: 0.0059, th: 0.0044 };
  const cam = (k) => track([[33.4, near[k]], [37.2, wide[k]], [48.4, wide[k]], [56, all[k]]], t);
  // The low of the day keeps its place on the screen as the camera backs away.
  const floorAt = (c) => c.y + dir * ((c === near ? 6 : mid) - LEG.low) * c.th,
    ground = track([[33.4, floorAt(near)], [37.2, floorAt(wide)], [48.4, floorAt(wide)], [56, floorAt(all)]], t);
  // The session stays pinned to the profile until it runs out of room.
  const bw = cam("bw"),
    spill = at - (cam("right") - cam("left")) / bw,
    first = (spill + sqrt(spill * spill + 9)) / 2;
  const camera = { x: cam("left") * W, y: ground * H, bw: bw * W, th: cam("th") * H, bar: first - 1.5 / (1 + abs(spill)), tick: LEG.low };

  // The tide goes with price.
  const shore = (tall ? 0.8 : 0.765) * H;
  const tide = (price(t) - track([[33.4, 6], [37.2, mid]], t)) * dir * 0.0007 * H * hill(7, 10, 52, 58, t);
  const sea = shore - tide;

  // One light: sun, then moon.
  const R = tall ? 0.062 * H : 0.082 * H;
  const w = (x, y, r) => [x * W, y * H, r * R];
  const sun = t > 97.9
    ? track([[98.2, w(0.7, 0.86, 0.8)], [103, w(tall ? 0.7 : 0.72, 0.24, 0.62)], [LENGTH, w(tall ? 0.7 : 0.725, 0.2, 0.6)]], t)
    : track([[1.6, w(0.32, 0.9, 1.35)], [8.5, w(0.32, 0.6, 1.3)], [20, w(0.25, 0.2, 0.72)], [32, w(0.3, 0.16, 0.66)], [50, w(0.4, 0.14, 0.7)], [58, w(0.24, 0.2, 0.74)], [68, w(0.24, 0.22, 0.74)], [90, w(0.5, 0.5, 1.5)], [94, w(0.56, 0.6, 1.5)], [97.8, w(0.56, 0.9, 1.4)]], t);
  const disc = t > 97.9 ? hill(98.4, 100, 104.6, 107.6, t) : t > 80 ? step(92.4, 93.8, t) : 1 - max(flat, step(0.08, 0.42, storm));

  // Ranges, far to near. They sink while price is up, and return at dusk.
  const rise = track([[0, 1], [6, 0.95], [12, 0.44], [32, 0.44], [35, 0.3], [56, 0.36], [66.6, 0.36], [68.8, -0.3], [91.6, -0.3], [94.2, 1]], t);
  const drop = (1 - rise) * 0.3 * H;
  const v = (height, tree, zoom, shift, depth, pitch, seen = 1) => ({
    layer: [shore + 4 + drop * (0.55 + 0.6 * depth), height * H, tree, seen],
    view: [zoom, shift, depth, pitch],
  });
  const u = tall ? 0.55 : 1,
    k = tall ? 0.66 : 1;
  const frame = tall ? [0.06, 0.94, shore / H + 0.004, 0.5] : [0.1, 0.9, shore / H + 0.004, 0.63];
  const settle = t < 80 ? 1 : step(92.3, 94.8, t);
  const wideView = 0.88 * u + 0.08;
  const own = {
    frame,
    zoom: mix(1 / (frame[1] - frame[0]), wideView, settle),
    shift: mix(0, tall ? 0.02 : 0.05, settle),
    base: mix(frame[2] * H, shore + 4 + drop * 0.7, settle),
    height: mix(frame[3] * H, 0.36 * H * k, settle),
  };
  const hills = [
    v(0.31 * k, 0, 0.7 * u, 0.02, 0, 3, 1 - flat),
    v(0.24 * k, 0, 0.8 * u, -0.05, 0.2, 3, 1 - flat),
    { layer: [own.base, own.height, settle > 0.6 ? 4 : 0, t < 80 ? 1 - flat : step(91.4, 92.3, t)], view: [own.zoom, own.shift, t < 80 ? 0.4 : mix(1, 0.4, settle), 3] },
    v(0.085 * k, 13, 0.9 * u, 0.04, 0.8, 3.6, 1 - flat),
    v(0, 0, 1, 0, 1, 3, 0),
    v(0, 0, 1, 0, 1, 3, 0),
  ];

  // The flock: where the crowd is when it is not doing anything else.
  const c = (x, y, r, fold) => [x * W, y * H, r * H * (tall ? 0.56 : 1), fold];
  // Through the storm it stays on the side price came from, clear of the path.
  const side = (x, y, r, k) => c(x - (tall ? 0.14 : 0.1), dir > 0 ? (tall ? y * 0.62 : y) : 0.76 - y, r * (dir > 0 ? 1 : 0.85), k);
  const flock = track(
    [[0, c(0.16, 0.36, 0.13, 0.8)], [6, c(0.44, 0.3, 0.15, 0.95)], [11, c(0.4, 0.15, 0.1, 0.8)], [18, c(0.56, 0.12, 0.085, 0.75)], [25, c(0.74, 0.13, 0.075, 0.6)], [30, c(0.8, 0.14, 0.055, 0.3)], [32.8, c(0.8, 0.15, 0.05, 0.25)], [35, side(0.55, 0.25, 0.2, 1.1)], [40, side(0.44, 0.24, 0.16, 0.95)], [43.6, side(0.5, 0.24, 0.15, 0.9)], [46.5, side(0.56, 0.24, 0.2, 1.15)], [54, side(0.4, 0.22, 0.13, 0.9)], [60, tall ? c(0.24, 0.42, 0.12, 0.85) : c(0.42, 0.2, 0.12, 0.85)], [62, tall ? c(0.26, 0.4, 0.12, 0.85) : c(0.44, 0.2, 0.12, 0.85)], [66, c(0.5, 0.22, 0.13, 0.85)], [70, tall ? c(0.5, 0.13, 0.13, 0.9) : c(0.14, 0.3, 0.14, 1)], [77, tall ? c(0.5, 0.13, 0.13, 0.9) : c(0.15, 0.36, 0.15, 1)], [81, c(0.5, 0.42, 0.24, 1)], [85, c(0.3, tall ? 0.14 : 0.2, 0.13, 1)], [91, c(0.24, tall ? 0.15 : 0.22, 0.12, 0.95)], [95, c(0.42, 0.26, 0.16, 1.05)], [99, c(0.6, 0.5, 0.12, 0.9)], [LENGTH, c(0.16, 0.36, 0.13, 0.8)]],
    t,
  );

  const plant = t < 72.2 ? 0 : exp(mix(0, SEEDS_LOG, clamp((t - 72.2) / 3.9)));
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
    low = blend(pick(air, 2), [0.42, 0.17, 0.17], storm * under * 0.9),
    dark = pick(air, 6);
  const shot = {
    t, dir, open, breath, at, storm, flat, night, chop, camera, flock, own, hills, flash, bolt, ladder: { on: hill(37.2, 38.2, 45.4, 47, t), draw: clamp((t - 37.2) / 3.4), touch: step(42.6, 43.2, t) },
    sun: { x: sun[0], y: sun[1], r: sun[2] },
    sky: { uTop: top, uMid: middle, uLow: low, uCloud: pick(air, 3), uSunCol: pick(air, 4), uHorizon: (sea / H) * 1.02, uStorm: storm, uNight: night, uFlat: flat, uFlash: flash, uDisc: disc * (1 - open), uGlow: track([[0, 0.5], [5, 0.95], [14, 0.55], [30, 0.5], [34, 0.2], [55, 0.6], [92, 0.8], [95, 1], [99, 0.5], [LENGTH, 0.4]], t) * mix(1, disc, 0.6) },
    air: { far: pick(air, 5), near: dark, mist: pick(air, 7) },
    sea: { uSea: sea, uSwell: chop, uFade: 1 - flat, uDisc: disc * (1 - open), uDeep: blend(dark, top, 0.3), uShallow: blend(blend(middle, low, 0.3), top, 0.25), uFoam: blend(blend(middle, [1, 1, 0.94], 0.62), pick(air, 4), 0.18) },
    line: sea,
    mirror: 0.34 * (1 - flat) * (1 - clamp(chop * 2.6)) * (1 - 0.6 * night) * (1 - 0.7 * open),
    ink: { up: pick(ink, 0), down: pick(ink, 1), edge: pick(ink, 2), heart: pick(ink, 3), ring: pick(ink, 4), rim: pick(ink, 5), root: pick(ink, 6), tip: pick(ink, 7), bird: pick(ink, 8), value: pick(book, 0), rest: pick(book, 1), most: pick(book, 2) },
    haze: track([[0, 0.9], [30, 0.8], [34, 0.45], [55, 0.85], [94, 0.9], [102, 0.6]], t),
    // Trades in flight: the more hurry, the more of them in the air at once.
    window: track([[7, 44], [30, 34], [33.4, 34], [35, 62], [48, 62], [52, 50]], t),
    // Most of a bar's crowd is on its way before the bar is.
    early: track([[7, 0], [9, 32], [30, 26], [33.4, 26], [35, 50], [48, 50], [52, 44]], t),
    lift: t > 66.8 ? t - 66.8 : 0,
    // Once a bar is done its trades cross to the profile.
    filed: at + 8 * step(56.6, 59.6, t),
    ahead: track([[30, 0], [33.4, 0], [35.8, 1]], t), // the trapped, on their way out
    now: at < bars.length ? forming(at).close : bars.at(-1).close,
    // Everything a trader would have on the screen.
    chart: hill(8.4, 12, 57.6, 59.6, t),
    candles: 1 - step(57.4, 59.6, t),
    poc: { on: hill(14, 16, 60, 62, t), tick: busiest(t) * CELL, next: step(51.5, 54, t) },
    zones: { low: hill(16.5, 19, 36, 39, t), high: hill(12.6, 15, 46.5, 50, t), kept: step(34.6, 36, t) },
    // Both turns are up together once the second has paid.
    turns: [max(hill(32.6, 33.4, 37.6, 39.4, t), hill(46.6, 48, 51, 53, t)), hill(43.6, 44.4, 51, 53, t)],
    heat: hill(29.8, 32.8, 33.6, 35.2, t),
    fallen: step(61.8, 65.4, t),
    planted: t >= 69 && t < 84,
    plant,
    bloom: hill(75.4, 77, 79.8, 81, t),
    gust: clamp((t - 79.7) / 1.9),
    families: [hill(77, 78, 78.6, 79, t), hill(77.9, 79, 79.5, 80, t)],
    leaving: t >= 79.6 ? t - 79.6 : 0,
    curl: { on: hill(68.9, 69.5, 74.6, 76, t), draw: step(69, 70, t), bend: step(69.9, 72, t), arc: step(71.8, 72.3, t) },
    zoom: { on: hill(81.2, 81.3, 91.9, 92.7, t), draw: clamp((t - 81.3) / 2.9), z: octave(t), both: step(89.9, 91.4, t) },
    dawn: t < 20 ? t : 99,
    lights: t > 90 ? t - 98 : -1,
    fall: { m: 0.5 * pow(MINOR, 3 - octave(t)), y: pow(MAJOR, 3 - octave(t)) },
  };
  // At the close the last few in the air come down too.
  shot.trades = printed(at) + shot.early + shot.window * step(57, 58.6, t);
  return shot;
}
// Light or dark controls, by what the water is doing behind them.
export const lightInk = (t) => t < 67.6 || t > 91.7;
