import { MAJOR, MINOR, clamp, floor, mix, random } from "./math.js";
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
// the whole climb again at a smaller size. That is what the camera backs out of.
export const climb = range([[0, 0], [0.5, 1], [1, 0]], 11, 7, true).at(-1);
export const peak = sample(range([[0, 0], [0.5, 1], [1, 0]], 11, 6, true).at(-1));

// Five ranges for the view, far to near.
const bases = [
  [[0, 0.42], [0.2, 0.86], [0.36, 0.4], [0.6, 1], [0.8, 0.45], [1, 0.7]],
  [[0, 0.7], [0.13, 0.95], [0.4, 0.2], [0.55, 0.5], [0.78, 0.18], [1, 0.9]],
  [[0, 0.95], [0.3, 0.35], [0.47, 0.55], [0.7, 0.12], [0.9, 0.8], [1, 0.62]],
  [[0, 0.75], [0.12, 0.9], [0.44, 0.22], [0.62, 0.36], [0.84, 0.3], [1, 1]],
  [[0, 1], [0.26, 0.5], [0.5, 0.3], [0.72, 0.38], [1, 0.72]],
];
export const ranges = bases.map((b, k) => sample(range(b, 401 + k * 77, k < 2 ? 5 : 4).at(-1)));
