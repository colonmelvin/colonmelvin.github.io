const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const TAU = Math.PI * 2,
  phi = Math.PI * (3 - Math.sqrt(5)),
  { sin, cos, exp, pow, abs, max, min, floor, round } = Math;
const clamp = (n) => max(0, min(1, n)),
  mix = (a, b, f) => a + (b - a) * f,
  smooth = (v) => {
    let s = clamp(v);
    return s * s * (3 - 2 * s);
  };
const step = (a, b, t) => smooth((t - a) / (b - a)),
  hill = (a, b, c, d, t) => step(a, b, t) * (1 - step(c, d, t));
function random(n) {
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
const rand = random(39042),
  num = Array.from({ length: 8192 }, rand),
  hash = (i) => num[i & 8191];
function noise(x) {
  let i = floor(x);
  return mix(hash(i), hash(i + 1), smooth(x - i)) - 0.5;
}
function fb(x) {
  return (
    noise(x) +
    0.52 * noise(2.06 * x + 83) +
    0.25 * noise(4.2 * x + 4) +
    0.13 * noise(8.6 * x + 61) +
    0.064 * noise(18.1 * x)
  );
}
const dot = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
};
function tile(w, h, res = 1) {
  let c = document.createElement("canvas");
  c.width = max(1, round(w * res));
  c.height = max(1, round(h * res));
  let b = c.getContext("2d");
  b.scale(res, res);
  return b;
}
function size(c, w, h, d) {
  c.width = max(1, round(w * d));
  c.height = max(1, round(h * d));
  c.getContext("2d").setTransform(d, 0, 0, d, 0, 0);
}

export {
  $,
  $$,
  TAU,
  phi,
  sin,
  cos,
  exp,
  pow,
  abs,
  max,
  min,
  floor,
  round,
  clamp,
  mix,
  smooth,
  step,
  hill,
  random,
  hash,
  noise,
  fb,
  dot,
  tile,
  size,
};
