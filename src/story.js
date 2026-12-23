import { GOLDEN, clamp, mix, step, hill, track, min, max, sqrt, exp, log } from "./math.js";
import { LEG, MARK, SEEDS, bars, printed } from "./session.js";

// One number, `s`, runs the whole page: the section, plus how far through it.
export const SCENES = ["open", "rule", "balance", "quiet", "initiative", "settle", "measure", "bend", "again", "view", "night"];
// Where each scene rests, used when the visitor prefers reduced motion.
export const REST = [0, 1.45, 2.62, 3.52, 4.62, 5.45, 6.52, 7.72, 8.56, 9.3, 10.3];

const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const palette = (rows) => rows.map(([s, line]) => [s, line.split(" ").flatMap(rgb)]);
const pick = (row, i) => row.slice(i * 3, i * 3 + 3);

// top, middle, horizon, storm cloud, sunlight, far range, near range, mist
const AIR = palette([
  [0, "3d95ad a6d5c2 ffdc7d 6d9a9a ffefa8 74aaa1 072427 f3dc9c"],
  [1.0, "55a8ba b5dcc8 ffe695 6d9a9a ffefa8 9ac7b6 0f3535 ffedb8"],
  [2.0, "6fb9c6 c3e3d1 fdeab0 7ba4a2 fff3bf a3cbbb 123a39 fff0c4"],
  [2.75, "6fb9c6 c3e3d1 fdeab0 7ba4a2 fff3bf a3cbbb 123a39 fff0c4"],
  [3.2, "8fa9a2 bfc6a4 ead587 5a706c ffe689 98a88d 172f2d e8d796"],
  [3.7, "7f9a98 b5bb98 e8cd70 40565a ffe070 8a9b84 122828 e0cc82"],
  [4.06, "111a38 2c3d61 8c8a52 0a0f26 ffd049 34465f 070d1d 5d6a66"],
  [4.72, "111a38 2c3d61 8c8a52 0a0f26 ffd049 34465f 070d1d 5d6a66"],
  [5.08, "6bb2c4 b9dcd0 fbe3a2 5e93a0 fff0b5 8fbfb5 10383a fbeabb"],
  [5.72, "6bb2c4 b9dcd0 fbe3a2 5e93a0 fff0b5 8fbfb5 10383a fbeabb"],
  [6.04, "ffc220 ffc220 ffc220 ffc220 ffc220 f5ae10 b8650a ffc220"],
  [7.95, "ffbb12 ffbb12 ffbb12 ffbb12 ffbb12 f2a40c a8520a ffbb12"],
  [8.6, "ffb80f ffb30f ffa814 e08a20 ffd45a e88a1c 3a1420 ffb640"],
  [8.94, "2a2250 bb4168 ff9c45 4b2550 ffc27a a94f70 150d28 ff9560"],
  [9.55, "2a2250 bb4168 ff9c45 4b2550 ffc27a a94f70 150d28 ff9560"],
  [9.96, "050920 0e2145 2b4f6c 070f28 dbe8d6 20415d 03070f 34607a"],
]);
// buying seed, selling seed, seed edge, head middle, head ring, head rim, petal root, petal tip
const PIGMENT = palette([
  [0, "ffc21f 4b1c0c 2a1006 b9983a 6b3012 f2a31c d4700a ffd035"],
  [3.6, "ffc21f 4b1c0c 2a1006 b9983a 6b3012 f2a31c d4700a ffd035"],
  [4.0, "ffdc55 e0632f 0c1024 ffe08a f0b045 ffce4f d4700a ffd035"],
  [4.75, "ffdc55 e0632f 0c1024 ffe08a f0b045 ffce4f d4700a ffd035"],
  [5.05, "f6a90f 4b1c0c 3a1808 fff0a6 ffcb45 f59a1c d4700a ffd035"],
  [5.75, "f6a90f 4b1c0c 3a1808 fff0a6 ffcb45 f59a1c d4700a ffd035"],
  [6.0, "b8420a 35140a 2a1006 a8390a 5a240e 3a160a c2410a fff3b4"],
  [7.2, "b8420a 35140a 2a1006 a8390a 5a240e 3a160a c2410a fff3b4"],
  [7.5, "b8420a 35140a 2a1006 ffcf4a b5501a ff9d1c c2410a fff3b4"],
  [8.6, "b8420a 35140a 2a1006 ffcf4a b5501a ff9d1c c2410a fff3b4"],
  [8.94, "ffcf6a 8a2540 5c1734 fff0b8 ffc14d ff8b32 d63a34 ffb352"],
  [9.55, "ffcf6a 8a2540 5c1734 fff0b8 ffc14d ff8b32 d63a34 ffb352"],
  [9.95, "fff6d6 c9d6cf 23385a fffbe6 f1ecca c3d3cd 3b5578 9fb9c4"],
]);

// `words` is how far down an upright screen the longest text reaches.
export function layout(W, H, words = 0.44) {
  const tall = W < 760 || W / H < 0.86;
  // Upright screens give the picture whatever height the words leave it.
  const fit = tall ? clamp((0.985 - words) / 0.55, 0.42, 1) : 1,
    down = (y) => 1 - (1 - y) * fit;
  // The art keeps clear of the words: beside them when wide, below when tall.
  const art = tall ? { x: 0.5 * W, y: down(0.715) * H, r: min(0.31 * W, 0.17 * H * fit) } : { x: 0.7 * W, y: 0.53 * H, r: min(0.29 * H, 0.19 * W) };
  // The breathing guide: a ring wide enough to hold its words.
  const ring = { x: W / 2, y: (tall ? 0.4 : 0.45) * H, r: tall ? min(0.445 * W, 0.31 * H) : min(0.4 * W, 0.31 * H) };
  return { W, H, tall, art, ring, fit, down };
}

const NEXT = [
  // bars printed by scene
  [1.66, 0], [2.0, 15], [2.7, 37], [3.0, 41], [3.42, 50], [3.55, 51], [3.68, 52.6], [3.96, 53],
  [4.17, 58], [4.32, 63.5], [4.52, 70], [4.8, 72], [5.14, 100],
];

export function scene(s, L, { dir, angle, open, breath, dawn }) {
  const { W, H, tall, art, fit, down } = L;
  const air = track(AIR, s),
    ink = track(PIGMENT, s);
  const under = (1 - dir) / 2;
  const storm = track([[3.3, 0], [3.7, 0.16], [4.02, 0.9], [4.22, 1], [4.5, 0.92], [4.72, 0.75], [4.98, 0]], s);
  // Selling darkens the horizon to embers.
  const fall = storm * under;
  const low = pick(air, 2).map((c, i) => mix(c, [0.32, 0.17, 0.2][i], fall));
  const flat = track([[5.8, 0], [6.02, 1], [8.52, 1], [8.8, 0]], s);
  const night = step(9.6, 10, s);
  const at = track(NEXT, s);
  const plant = s < 7.22 ? 0 : exp(mix(0, log(SEEDS), clamp((s - 7.22) / 0.36)));
  const planted = s >= 7.05;

  // Where the head is, and the radius it would have with every seed home.
  const w = (x) => x * W,
    h = (y) => y * H;
  const big = tall ? min(0.33 * W, 0.2 * H) : min(0.272 * H, 0.22 * W);
  const small = tall ? 0.075 * H * fit : 0.115 * H;
  const home = tall ? [w(0.5), h(0.385), big] : [w(0.655), h(0.455), big];
  const show = [art.x, art.y, art.r];
  const sky = tall ? [w(0.82), h(down(0.44)), small * 0.8] : [w(0.885), h(0.275), small];
  const wild = tall ? [w(0.46), h(down(0.585)), 0.14 * H * fit] : [w(0.69), h(0.33), 0.23 * H];
  // After a rise the sun sits low, clear of the path; after a fall, high.
  const lodge = tall ? [w(0.2), h(down(0.66)), small * 0.95] : [w(mix(0.53, 0.545, under)), h(mix(0.83, 0.2, under)), small * mix(1.5, 1.05, under)];
  const gone = [w(1.2), h(0.5), small];
  const high = tall ? [w(0.8), h(down(0.5)), small * 0.7] : [w(0.9), h(0.27), small * 0.95];
  const moon = tall ? [w(0.5), h(0.255), min(0.27 * W, 0.13 * H)] : [w(0.7), h(0.355), min(0.255 * H, 0.19 * W)];
  const sun = track(
    [[0.12, home], [0.95, show], [1.6, show], [2.0, sky], [3.55, sky], [4.1, wild], [4.72, wild], [5.0, lodge], [5.76, lodge], [6.04, gone], [6.9, gone], [7.05, show], [7.76, show], [8.08, high], [8.62, high], [8.98, home], [9.5, [home[0], home[1] + 0.05 * H, home[2]]], [9.98, moon]],
    s,
  );
  sun[1] += (1 - dawn) * 0.62 * H;

  // The camera. When price leaves, the scale has to change to keep it on screen.
  const mid = (LEG.low + LEG.top) / 2;
  const near = tall ? { x: 0.8, y: down(0.69), bw: 0.034, th: 0.0066 * fit } : { x: 0.8, y: 0.655, bw: 0.0205, th: 0.0088 };
  const wide = tall ? { x: 0.84, y: down(0.7), bw: 0.0215, th: 0.0031 * fit } : { x: 0.845, y: 0.535, bw: 0.0138, th: 0.0051 };
  const all = tall ? { x: 0.98, y: down(0.7), bw: 0.0096, th: 0.0031 * fit } : { x: 0.68, y: 0.53, bw: 0.0064, th: 0.0047 };
  const leg = tall ? { x: 0.9, y: down(0.69), bw: 0.0315, th: 0.0032 * fit } : { x: 0.93, y: 0.51, bw: 0.0182, th: 0.0051 };
  const cam = (key) => track([[3.98, near[key]], [4.4, wide[key]], [4.78, wide[key]], [5.12, all[key]], [5.8, all[key]], [6.08, leg[key]]], s);
  const lead = track([[4.62, at], [4.8, at], [5.12, 100]], s);
  const anchorBar = s > 5.8 ? mix(100, 74, step(5.8, 6.08, s)) : s > 4.62 ? lead : at;
  const camera = {
    x: cam("x") * W,
    y: cam("y") * H,
    bw: cam("bw") * W,
    th: cam("th") * H,
    bar: anchorBar,
    tick: track([[3.98, 0], [4.4, mid]], s),
  };

  // Ranges, far to near: base, height, trees, opacity / zoom, shift, depth, bar pitch.
  const rise = track([[0, 1], [0.9, 0.16], [2, 0.3], [3.6, 0.3], [4.1, 0.24], [5.75, 0.26], [6.0, -0.14], [8.62, -0.14], [8.98, 1], [10, 1]], s);
  const drop = (1 - rise) * 0.62 * H;
  const lift = tall ? 0.045 : 0;
  const v = (base, height, tree, zoom, shift, depth, pitch, seen = 1) => ({
    layer: [(base - lift) * H + drop * (0.75 + 0.45 * depth), height * H, tree, seen],
    view: [zoom, shift, depth, pitch],
  });
  const u = tall ? 0.55 : 1;
  const k = tall ? 0.72 : 1;
  const drawn = step(8.56, 8.7, s);
  const frame = tall ? [0.05, 0.95, 0.92, 0.44 * fit] : [0.36, 0.95, 0.9, 0.6];
  const settle = step(8.7, 9.0, s);
  const early = s < 5;
  const zoom = mix(1 / (frame[1] - frame[0]), 0.86 * u + 0.1, early ? 1 : settle);
  const own = {
    zoom,
    shift: mix(-(frame[0] - 0.5) * (1 / (frame[1] - frame[0])) - 0.5, tall ? 0.02 : 0.05, early ? 1 : settle),
    base: mix(frame[2] * H, (0.83 - lift) * H + drop, early ? 1 : settle),
    height: mix(frame[3] * H, 0.32 * H * k, early ? 1 : settle),
  };
  const hills = [
    v(0.76, 0.27 * k, 0, 0.7 * u, 0.02, 0.0, 3),
    v(0.8, 0.27 * k, 0, 0.8 * u, -0.05, 0.16, 3),
    { layer: [own.base, own.height, settle > 0.5 || early ? 5 : 0, early ? 1 : drawn], view: [own.zoom, own.shift, early ? 0.42 : mix(1, 0.42, settle), 3] },
    v(0.88, 0.25 * k, 11, 0.9 * u, 0.04, 0.64, 3.4),
    v(0.96, 0.25 * k, 22, 0.8 * u, 0.0, 0.85, 4.2),
    v(1.06, 0.27 * k, 42, 0.62 * u, 0.0, 1, 5.6),
  ];

  return {
    s,
    dir,
    angle,
    open,
    breath,
    sky: { uTop: pick(air, 0), uMid: pick(air, 1), uLow: low, uCloud: pick(air, 3), uSunCol: pick(air, 4), uHorizon: track([[0, 0.72], [2, 0.92], [5.7, 0.92], [8.4, 0.95], [9, 0.76], [10, 0.86]], s), uStorm: storm, uNight: night, uFlat: flat, uGlow: track([[0, 0.9], [1, 0.5], [3, 0.6], [4, 0.28], [5, 0.7], [8.9, 0.95], [9.6, 0.9], [10, 0.42]], s) },
    air: { far: pick(air, 5), near: pick(air, 6), mist: pick(air, 7) },
    ink: { up: pick(ink, 0), down: pick(ink, 1), edge: pick(ink, 2), heart: pick(ink, 3), ring: pick(ink, 4), rim: pick(ink, 5), root: pick(ink, 6), tip: pick(ink, 7) },
    // The near hills fall into shadow wherever words sit on them.
    shade: track([[0, 1], [0.7, 0], [8.8, 0], [9, 0.75], [9.6, 0.5], [10, 0.2]], s),
    // While the ladder is up, only the move itself stays in view.
    alone: tall ? 0 : step(5.95, 6.1, s) * (1 - step(6.74, 6.8, s)),
    haze: track([[0, 0.85], [4, 0.5], [5, 0.85], [8.9, 0.9], [10, 0.6]], s),
    hills,
    own,
    storm,
    flat,
    night,
    sun: { x: sun[0], y: sun[1], r: sun[2] },
    camera,
    at,
    // Run past the end so the last trades finish their flight.
    trades: printed(at) * 1.13,
    window: track([[2, 46], [3.9, 46], [4.02, 150], [4.6, 150], [5, 90]], s),
    profile: hill(5.16, 5.42, 5.76, 5.98, s),
    shelf: tall ? { x: 0.95 * W, w: min(0.0125 * W, 6) } : { x: 0.95 * W, w: 0.0056 * W },
    spill: planted ? 1 : step(6.76, 7.04, s),
    planted,
    plant: planted ? plant : 0,
    sown: step(7.4, 7.6, s),
    petals: s < 3.9 ? track([[1.62, 1], [2.0, 1], [3.1, 1], [3.6, 0.72]], s) : s < 7 ? 0 : track([[7.5, 0], [7.68, 1], [9.62, 1], [9.9, 0]], s),
    gust: s < 7 ? clamp((s - 3.74) / 0.36) : 0,
    families: [hill(1.12, 1.4, 1.54, 1.62, s), hill(1.3, 1.52, 1.56, 1.64, s)],
    ladder: { on: hill(6.1, 6.2, 6.72, 6.8, s), draw: clamp((s - 6.1) / 0.34) },
    curl: { on: hill(6.1, 6.14, 7.5, 7.64, s), bend: step(6.84, 7.16, s), arc: step(7.14, 7.22, s) },
    rounds: clamp((s - 8.2) / 0.36) * 6,
    stroke: hill(7.98, 8.0, 8.64, 8.74, s),
    trail: hill(5.2, 5.34, 5.76, 5.9, s),
    R: big,
  };
}

// Dark or light words for the header, by what is behind it.
export const lightInk = (s) => (s > 3.83 && s < 4.95) || s > 8.76;

export function clock(s) {
  const m = track([[0, 408], [1, 455], [2, 570], [3, 655], [3.9, 690], [4.7, 742], [5.7, 870], [7, 925], [8, 960], [9, 1022], [10, 1245]], s);
  const t = Math.round(m),
    hr = Math.floor(t / 60);
  return `${((hr + 11) % 12) + 1}:${String(t % 60).padStart(2, "0")} ${hr < 12 ? "am" : "pm"}`;
}
export { GOLDEN, MARK, LEG, SEEDS, bars, max, sqrt };
