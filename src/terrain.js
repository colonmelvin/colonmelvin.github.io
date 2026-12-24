import { MAJOR, MINOR, clamp, exp, floor, max, min, mix, pow, random, round } from "./math.js";
import { CLIMB, LEG, path, profile, widest } from "./session.js";
// Benoit Mandelbrot sketched markets with a three-stroke generator: up, back,
// up, then every stroke replaced by a small copy of all three. This is his
// construction with the session's own proportions. Pushes cover .618 of the
// height and .382 of the time; the pullback gives .382 of a push back.
export const LEVELS = 6;
export const COLUMNS = 1024;

function refine(points, roll, depth, exact) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      dx = b.x - a.x,
      dy = b.y - a.y;
    let widths = [MINOR, 1 - 2 * MINOR, MINOR],
      push = MAJOR,
      back = MINOR;
    // The first two rounds are drawn exactly. After that the order of the
    // strokes and their depth vary, as they do in the field.
    if (depth > 1 && !exact) {
      const k = floor(roll() * 3);
      widths = [widths[k], widths[(k + 1) % 3], widths[(k + 2) % 3]];
      push += (roll() - 0.5) * 0.2;
      back += (roll() - 0.5) * 0.2;
    }
    const put = (f, y) => {
      const x = a.x + dx * f;
      out.push({ x, y: a.y + dy * y, flat: a.y + dy * f });
    };
    put(widths[0], push);
    put(widths[0] + widths[1], back);
    out.push({ x: b.x, y: b.y, flat: b.y });
  }
  return out;
}

export function range(base, seed, levels = LEVELS, exact = false) {
  const roll = random(seed);
  const rounds = [base.map(([x, y]) => ({ x, y, flat: y }))];
  for (let k = 1; k <= levels; k++) rounds.push(refine(rounds[k - 1], roll, k, exact));
  return rounds;
}

export function sample(points, columns = COLUMNS) {
  const out = new Float32Array(columns);
  let j = 1;
  for (let i = 0; i < columns; i++) {
    const x = i / (columns - 1);
    while (j < points.length - 1 && points[j].x < x) j++;
    const a = points[j - 1],
      b = points[j];
    out[i] = mix(a.y, b.y, clamp((x - a.x) / (b.x - a.x || 1)));
  }
  return out;
}

// One stroke of buying and one of selling, never varied, so any push in it is
// the whole climb again at a smaller size. The first stroke up is the day we
// watched, print by print; the first stroke down is the same day sold. A day is
// 34 bars and 144 ticks of it, and the mountain is 610 by 610.
export const TICKS = 610;
export const DAY = 0.5 * MINOR ** 3;
export const BARS = (CLIMB.to - CLIMB.from) / DAY;
const generated = range([[0, 0], [0.5, 1], [1, 0]], 11, 7, true).at(-1);
const day = Array.from({ length: 137 }, (_, i) => {
  const f = i / 136,
    tick = path[round((path.length - 1) * ((CLIMB.from + f * (CLIMB.to - CLIMB.from)) / ((path.length - 1) / 16)))];
  return { x: f * DAY, y: ((tick - LEG.low) / (LEG.top - LEG.low)) * MAJOR ** 3 };
});
export const climb = [
  ...day,
  ...generated.filter((p) => p.x > DAY + 1e-9 && p.x <= 0.5),
  ...day.slice(1).map((p) => ({ x: 0.5 + p.x, y: 1 - p.y })),
  ...generated.filter((p) => p.x > 0.5 + DAY + 1e-9),
];
// The part of it on the screen, from one edge to the other.
const window_ = new Float32Array(COLUMNS);
export function skyline(from, to) {
  let j = 1;
  for (let i = 0; i < COLUMNS; i++) {
    const x = from + ((to - from) * i) / (COLUMNS - 1);
    if (x <= 0 || x >= 1) {
      window_[i] = 0;
      continue;
    }
    while (j < climb.length - 1 && climb[j].x < x) j++;
    const a = climb[j - 1],
      b = climb[j];
    window_[i] = mix(a.y, b.y, clamp((x - a.x) / (b.x - a.x || 1)));
  }
  return window_;
}

// What a day leaves behind: its profile laid on its side and worn smooth, with
// other days either side of it. Three screens wide, today in the middle.
export const WIDE = 0.8;
// How high the land stands where a price was.
export function worn(row) {
  let sum = 0,
    all = 0;
  for (let k = -4; k <= 4; k++) {
    const w = exp(-0.5 * (k / 1.5) ** 2);
    sum += w * (profile.get(round(row + k)) || 0);
    all += w;
  }
  return pow(sum / all / widest, 0.85) * 0.9;
}
const others = [[[0.06, 0.05, 0.5], [0.24, 0.07, 0.8], [0.5, 0.06, 0.34], [0.78, 0.09, 0.62]], [[0.2, 0.08, 0.56], [0.42, 0.05, 0.3], [0.66, 0.08, 0.86], [0.92, 0.05, 0.42]]];
export function country(dir) {
  const keys = [...profile.keys()],
    middle = (min(...keys) + max(...keys)) / 2,
    rows = max(...keys) - min(...keys),
    roll = random(dir > 0 ? 131 : 977),
    rough = Array.from({ length: 252 }, roll);
  return Float32Array.from({ length: COLUMNS }, (_, i) => {
    const u = (i / (COLUMNS - 1)) * 3 - 1,
      row = middle - ((u - 0.5) / WIDE) * rows * dir;
    const side = u < 0.5 ? 0 : 1,
      q = side ? u - 1 : u + 1,
      other = others[side].reduce((v, [c, w, h]) => v + h * exp(-0.5 * ((q - c) / w) ** 2), 0) * (1 - 0.2 * rough[floor(((u + 1) / 3) * 251)]);
    return max(worn(row), other * 0.8) + 0.012;
  });
}

// The country beyond, far to near.
const bases = [
  [[0, 0.42], [0.2, 0.86], [0.36, 0.4], [0.6, 1], [0.8, 0.45], [1, 0.7]],
  [[0, 0.7], [0.13, 0.95], [0.4, 0.2], [0.55, 0.5], [0.78, 0.18], [1, 0.9]],
];
export const ranges = bases.map((b, k) => sample(range(b, 401 + k * 77, 5).at(-1)));
