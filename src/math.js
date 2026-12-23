export const TAU = Math.PI * 2;
export const PHI = (1 + Math.sqrt(5)) / 2;
// 1/φ and 1/φ². Traders write them .618 and .382. The second, taken of a
// full turn, is the angle a sunflower uses.
export const MAJOR = 1 / PHI;
export const MINOR = 1 / (PHI * PHI);
export const GOLDEN = TAU * MINOR;
export const SEEDS_LOG = Math.log(2584);

export const { sin, cos, exp, pow, abs, max, min, floor, round, sqrt, log, hypot } = Math;
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
export const mix = (a, b, f) => a + (b - a) * f;
export const smooth = (v) => {
  const s = clamp(v);
  return s * s * (3 - 2 * s);
};
export const step = (a, b, v) => smooth((v - a) / (b - a));
export const hill = (a, b, c, d, v) => step(a, b, v) * (1 - step(c, d, v));

export function random(seed) {
  let n = seed >>> 0;
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
const roll = random(39042);
const table = Float32Array.from({ length: 8192 }, roll);
export const hash = (i) => table[i & 8191];

// Piecewise eased track: [[time, value], ...]. Values may be numbers or arrays.
export function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [b, vb] = keys[i];
    if (t > b) continue;
    const [a, va] = keys[i - 1];
    const f = smooth((t - a) / (b - a));
    return Array.isArray(va) ? va.map((v, k) => mix(v, vb[k], f)) : mix(va, vb, f);
  }
  return keys[keys.length - 1][1];
}
