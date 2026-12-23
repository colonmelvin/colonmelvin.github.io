import { TAU, GOLDEN, sin, cos, pow, max, min, floor, sqrt, abs, clamp, mix, smooth, hash } from "./math.js";
import { SEEDS, CELL, prints } from "./session.js";
import { STRIDE } from "./stage.js";
// Every seed has four places it can be: a slot in the head, a trade in the
// session, a pile on the ground, a light at night. Nothing is ever added.
const PETALS = 55;
const MOON = 987;
const room = SEEDS + PETALS + 2;
const behind = new Float32Array(room * STRIDE),
  front = new Float32Array(room * STRIDE);
export const buffer = new Float32Array(room * STRIDE);
const TRADES = prints.length;

// Which spiral arm a slot sits on, numbered in order around the rim. Neighbours
// in the 89 family are 55 slots apart; in the 144 family, 89 apart.
const arm89 = (j) => ((j % 89) * 34) % 89;
const arm144 = (j) => ((j % 144) * 89) % 144;

// Order into chaos and back. The same head, pushed through a few moving folds.
const out = [0, 0];
function fold(x, y, k, t, i) {
  if (k < 0.002) {
    out[0] = x;
    out[1] = y;
    return;
  }
  const lag = t - hash(i + 9) * 0.5;
  x += k * 0.62 * sin(2.1 * y + lag * 0.72 + 1.3);
  y += k * 0.44 * sin(2.6 * x - lag * 0.93);
  x += k * 0.34 * sin(4.4 * y - lag * 1.12 + 0.5);
  y += k * 0.24 * sin(5.0 * x + lag * 1.31);
  x += k * 0.13 * sin(9.2 * y + lag * 1.9);
  y += k * 0.09 * sin(10.4 * x - lag * 2.2);
  const jitter = k * 0.075;
  out[0] = x * (1 + 0.55 * k) + (hash(i * 3 + 1) - 0.5) * jitter;
  out[1] = y * (1 + 0.12 * k) + (hash(i * 5 + 2) - 0.5) * jitter;
}

export function arrange(S, L, time, pointer, still) {
  const { W, H, tall } = L;
  const { sun, camera: cam, ink, storm, dir, night, open, planted } = S;
  let nb = 0,
    nf = 0;
  const put = (toFront, x, y, hl, hw, ang, kind, alpha, sheen, c, e) => {
    const b = toFront ? front : behind;
    let o = (toFront ? nf++ : nb++) * STRIDE;
    if (pointer.force > 0.01 && kind < 0.5) {
      const dx = x - pointer.x,
        dy = y - pointer.y,
        d = sqrt(dx * dx + dy * dy),
        reach = pointer.reach;
      if (d < reach) {
        const f = (1 - d / reach) ** 2 * pointer.force * reach * 0.42;
        x += (dx / (d + 0.01)) * f;
        y += (dy / (d + 0.01)) * f;
        ang += f * 0.02;
      }
    }
    b[o] = x;
    b[o + 1] = y;
    b[o + 2] = hl;
    b[o + 3] = hw;
    b[o + 4] = ang;
    b[o + 5] = kind;
    b[o + 6] = alpha;
    b[o + 7] = sheen;
    b[o + 8] = c[0];
    b[o + 9] = c[1];
    b[o + 10] = c[2];
    b[o + 12] = e[0];
    b[o + 13] = e[1];
    b[o + 14] = e[2];
  };

  // The head zooms out as it fills, so the first seeds are drawn large.
  const count = planted ? S.plant : SEEDS;
  const filled = planted ? max(count, 9) : SEEDS;
  const scale = sun.r / sqrt(filled);
  const inHead = planted ? count : max(SEEDS - S.trades, 0);
  const rim = scale * sqrt(max(inHead, 1)) * (still ? 1 : 1 + 0.006 * sin(time * 0.8) * (1 - storm));
  const calm = 1 - smooth(storm * 1.6);
  const seedL = min(scale * 1.02, sun.r * 0.2),
    seedW = seedL * 0.6;

  // Rays first, then the dark cushion the seeds sit in.
  const folded = 1 - S.petals;
  if ((S.petals > 0.01 || (S.gust > 0 && S.gust < 1)) && open < 0.99) {
    for (let m = 0; m < PETALS; m++) {
      const inner = m >= 21 ? 1 : 0;
      const a = (SEEDS + m) * GOLDEN + (inner ? 0.02 : 0),
        r1 = hash(m + 700),
        r2 = hash(m + 1300);
      const grown = clamp((1 - folded) * 1.5 - r1 * 0.5);
      let long = rim * (inner ? 0.235 : 0.275) * (0.84 + 0.32 * r2) * (S.gust > 0 ? 1 : smooth(grown));
      let wide = rim * (inner ? 0.09 : 0.1) * (0.85 + 0.3 * r1) * (S.gust > 0 ? 1 : 0.4 + 0.6 * smooth(grown));
      if (long < 0.5) continue;
      const sway = still ? 0 : 0.018 * sin(time * 0.9 + m * 1.7);
      let bend = (r2 - 0.5) * 0.24 + sway,
        x = sun.x + sin(a) * rim * 0.955 + sin(a + bend) * long * 0.96,
        y = sun.y - cos(a) * rim * 0.955 - cos(a + bend) * long * 0.96,
        ang = a - TAU / 4 + bend,
        alpha = 1;
      if (S.gust > 0) {
        // The storm takes the petals first.
        const g = clamp((S.gust - r1 * 0.45) / 0.55);
        const go = g * g;
        x -= go * W * (0.7 + r2 * 0.6);
        y += go * H * (r1 - 0.2) * 0.7 + sin(g * 9 + m) * 0.03 * H * g;
        ang += g * (5 + 7 * r2);
        wide *= 0.35 + 0.65 * abs(cos(g * 11 + m));
        alpha = 1 - smooth((g - 0.8) / 0.2);
        long *= 1 + 0.6 * g;
      }
      const shade = inner ? 1 : 0.86;
      const tip = [ink.tip[0] * shade, ink.tip[1] * shade * (0.93 + 0.1 * r1), ink.tip[2] * shade];
      put(false, x, y, long, wide, ang, 1, alpha, inner ? 0.35 : 0.1, tip, ink.root);
    }
  }
  const cushion = calm * (1 - open) * (planted ? clamp((count - 200) / 900) : clamp(1 - S.spill * 6)) * (1 - 0.85 * night);
  if (cushion > 0.01) {
    const dark = [mix(ink.edge[0], ink.ring[0], 0.32), mix(ink.edge[1], ink.ring[1], 0.32), mix(ink.edge[2], ink.ring[2], 0.32)];
    put(false, sun.x, sun.y, rim * 1.02, rim * 1.02, 0, 3, cushion, 0, dark, ink.edge);
  }

  const cw = min((cam.bw * 0.84) / 3, CELL * cam.th * 1.25),
    ch = CELL * cam.th;
  const X = L.ring.x,
    Y = L.ring.y,
    ring = L.ring.r * (still ? 0.86 : 0.74 + 0.26 * S.breath);
  const colour = [0, 0, 0];

  for (let j = 0; j < SEEDS; j++) {
    const i = SEEDS - 1 - j; // the outermost seed is the oldest, and trades first
    const h1 = hash(i + 40),
      h2 = hash(i * 2 + 77);
    const f = sqrt((j + 0.5) / filled);
    // Clockwise from twelve, the way the ladder will bend.
    const a = j * S.angle;
    let ux = sin(a) * f,
      uy = -cos(a) * f;
    let ang = a - TAU / 4;
    if (storm > 0.002 && !planted) {
      const k = storm * 1.05;
      fold(ux, uy, k, time + 0.05, i);
      const nx = out[0],
        ny = out[1];
      fold(ux, uy, k, time, i);
      if (storm > 0.12) ang = Math.atan2(ny - out[1], nx - out[0]);
      ux = out[0];
      uy = out[1];
    }
    let x = sun.x + ux * sun.r,
      y = sun.y + uy * sun.r;
    let hl = seedL * (0.78 + 0.22 * min(1, f * 3)),
      hw = seedW * (0.8 + 0.2 * min(1, f * 3));
    if (storm > 0.002 && !planted) {
      hl *= mix(1, tall ? 0.8 : 0.86, storm);
      hw *= mix(1, 0.56, storm);
    }
    // Olive in the middle, brown, then a ring of open florets.
    const heart = clamp(1 - f / 0.36),
      rimward = smooth((f - 0.66) / 0.24);
    for (let k = 0; k < 3; k++) colour[k] = mix(mix(ink.ring[k], ink.heart[k], smooth(heart * 1.5)), ink.rim[k], rimward) * (0.9 + 0.2 * h1);
    let sheen = still ? 0.35 : 0.5 + 0.5 * sin(a * 13 - f * 9 - time * 0.7);
    sheen = 0.12 + 0.6 * sheen * sheen;
    let alpha = 1,
      kind = 0,
      ahead = false;

    // Count the spirals: every other arm lights up, one family and then the other.
    if (S.families[0] > 0.001 && abs(S.angle - GOLDEN) < 2e-4 && f > 0.5) {
      const show = smooth((f - 0.5) / 0.1);
      const first = arm89(j) % 2 === 0 && arm89(j) < S.families[0] * 90 ? show * (1 - S.families[1] * 0.999) : 0;
      const second = arm144(j) % 2 === 0 && arm144(j) < S.families[1] * 145 ? show * S.families[1] : 0;
      const lit = max(first, second);
      colour[0] = mix(colour[0], 1, lit * 0.85);
      colour[1] = mix(colour[1], 0.93, lit * 0.85);
      colour[2] = mix(colour[2], 0.6, lit * 0.85);
      const dim = 1 - 0.4 * show * max(S.families[0], S.families[1]) * (1 - lit);
      colour[0] *= dim;
      colour[1] *= dim;
      colour[2] *= dim;
    }

    if (!planted) {
      const p = i < TRADES ? prints[i] : null;
      const went = p ? clamp((S.trades - i) / S.window) : 0;
      if (went > 0) {
        ahead = true;
        const e = smooth(went);
        let tx = cam.x + (p.bar - cam.bar) * cam.bw + p.col * cw,
          ty = cam.y - (p.tick - cam.tick) * dir * cam.th;
        const buying = p.up ? 0.5 + 0.5 * dir : 0.5 - 0.5 * dir;
        let tl = ch * 0.5,
          tw = cw * 0.47,
          ta = (-TAU / 4) * (p.up ? 1 : -1) * dir;
        if (S.profile > 0) {
          const q = smooth(clamp(S.profile * 1.7 - 0.7 * (i / TRADES)));
          const w = S.shelf.w;
          tx = mix(tx, S.shelf.x - (p.rank + 0.5) * w, q);
          ty = mix(ty, cam.y - (p.row * CELL - cam.tick) * dir * cam.th, q);
          tw = mix(tw, min(w, ch) * 0.47, q);
        }
        const arc = sin(went * Math.PI) * (0.03 + 0.2 * storm);
        const turn = i * 0.05 + time * 1.4 * storm;
        x = mix(x, tx, e) + cos(turn) * arc * H * (0.35 + h1);
        y = mix(y, ty, e) + sin(turn) * arc * H * (0.35 + h2) * 0.8 - arc * H * 0.4 * (1 - storm);
        hl = mix(hl, tl, e);
        hw = mix(hw, tw, e);
        ang = mix(ang % TAU, ta, e);
        for (let k = 0; k < 3; k++) colour[k] = mix(colour[k], mix(ink.down[k], ink.up[k], buying) * (0.92 + 0.14 * h1), e);
        sheen = mix(sheen, 0.3, e);
        if (S.alone > 0) alpha = mix(1, clamp((x / W - 0.41) / 0.05), S.alone);
      }
    }
    if (S.spill > 0) {
      // Everything falls, and waits on the ground to be planted.
      const g = clamp(S.spill * 1.5 - h1 * 0.5),
        fall = g * g;
      const px = (hash(i + 3000) * 1.06 - 0.03) * W,
        depth = pow(h2, 1.8) * (0.035 + 0.05 * hash(floor(px / W * 23) + 90)) * H;
      const py = H - depth + 2;
      x = mix(x, px, smooth(g));
      y = mix(y, py, fall);
      const pl = tall ? 4.2 : 5.6;
      hl = mix(hl, pl, g);
      hw = mix(hw, pl * 0.58, g);
      ang = mix(ang % TAU, h2 * TAU, g);
      for (let k = 0; k < 3; k++) colour[k] = mix(colour[k], mix(ink.ring[k], ink.rim[k], h1), g);
      ahead = true;
      if (planted) {
        const e = smooth(clamp((count * (1 + 0.17 * S.sown) - j) / max(1, count * 0.16)));
        if (e > 0) {
          const hx = sun.x + ux * sun.r,
            hy = sun.y + uy * sun.r,
            lift = sin(e * Math.PI);
          x = mix(px, hx, e) + lift * (h1 - 0.5) * 0.1 * W;
          y = mix(py, hy, e);
          hl = mix(pl, seedL * (0.78 + 0.22 * min(1, f * 3)), e);
          hw = mix(pl * 0.58, seedW * (0.8 + 0.2 * min(1, f * 3)), e);
          ang = mix(h2 * TAU, a - TAU / 4, e);
          for (let k = 0; k < 3; k++) {
            const full = mix(mix(ink.ring[k], ink.heart[k], smooth(heart * 1.5)), ink.rim[k], rimward) * (0.9 + 0.2 * h1);
            colour[k] = mix(colour[k], full, e);
          }
          ahead = e < 1;
        }
      }
    }
    if (night > 0) {
      if (j >= MOON) {
        // The rest of the head goes up as stars, or down into the trees.
        const g = smooth(clamp(night * 1.7 - h1 * 0.7));
        const low = h2 < 0.1;
        const drift = still ? 0 : time;
        // Fireflies stay out from under the list of practices.
        const sx = (low && !tall ? 0.4 + 0.62 * hash(i + 1500) : hash(i + 1500)) * W + (low ? 0.012 * W * sin(drift * 0.5 + i) : 0);
        const sy = low ? (0.72 + 0.16 * hash(i + 2500) + 0.012 * sin(drift * 0.7 + i * 2)) * H : pow(hash(i + 2500), 1.25) * 0.74 * H;
        x = mix(x, sx, g);
        y = mix(y, sy, g) - sin(g * Math.PI) * 0.1 * H * h1;
        const pulse = 0.5 + 0.5 * sin(drift * (0.7 + h1 * 1.2) + i);
        const size = low ? 7 + 9 * h1 : 1.3 + 5.4 * pow(h1, 9) + h2 * 1.2;
        hl = mix(hl, size, g);
        hw = mix(hw, size, g);
        if (g > 0.35) {
          kind = 2;
          alpha = mix(1, low ? (0.15 + 0.8 * pulse * pulse) * (tall ? 0.5 + 0.5 * open : 1) : 0.34 + 0.4 * pulse, g);
        }
        if (low) {
          colour[0] = mix(colour[0], 1, g);
          colour[1] = mix(colour[1], 0.76, g);
          colour[2] = mix(colour[2], 0.3, g);
          ahead = g > 0.5;
        }
      } else {
        // The moon keeps 987 of them, and opens into the breathing guide.
        const u = j / MOON,
          full = sqrt((j + 0.5) / MOON) * sun.r;
        const nr = mix(f * sun.r, full, night);
        let mx = sun.x + sin(a) * nr,
          my = sun.y - cos(a) * nr;
        const ml = mix(hl, (sun.r / sqrt(MOON)) * 1.0, night);
        hl = ml;
        hw = ml * 0.6;
        if (open > 0) {
          const spin = a + (still ? 0 : time * 0.035);
          const r = ring * (0.76 + 0.24 * u) + (still ? 0 : sin(5 * a + time * 0.5) * ring * 0.008);
          const o = smooth(clamp(open * 1.35 - 0.35 * h1));
          mx = mix(mx, X + sin(spin) * r, o);
          my = mix(my, Y - cos(spin) * r, o);
          hl = mix(hl, ring * 0.021, o);
          hw = mix(hw, ring * 0.0125, o);
          ang = mix(ang, spin - TAU / 4, o);
          if (j % 5 === 1) {
            colour[0] = mix(colour[0], 1, o * 0.9);
            colour[1] = mix(colour[1], 0.74, o * 0.9);
            colour[2] = mix(colour[2], 0.32, o * 0.9);
          }
        }
        x = mx;
        y = my;
        ahead = open > 0;
      }
    }
    if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue;
    put(ahead, x, y, max(hl, 0.7), max(hw, 0.6), ang, kind, alpha, sheen, colour, ink.edge);
  }
  buffer.set(behind.subarray(0, nb * STRIDE), 0);
  buffer.set(front.subarray(0, nf * STRIDE), nb * STRIDE);
  return { behind: nb, count: nb + nf, rim };
}
