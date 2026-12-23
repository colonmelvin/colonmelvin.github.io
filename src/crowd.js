import { TAU, GOLDEN, sin, cos, pow, floor, max, min, sqrt, abs, clamp, mix, smooth, hash } from "./math.js";
import { SEEDS, CELL, bars, forming, later, prints, profile, study, widest } from "./session.js";
import { STRIDE } from "./stage.js";
// The same 2,584 individuals all the way through: stars, birds, trades, seeds.
// Nobody is ever added, and nobody is in charge.
const PETALS = 55,
  GUIDE = 987,
  TRADES = prints.length,
  room = SEEDS + PETALS + bars.length * 2 + 2;
const behind = new Float32Array(room * STRIDE),
  front = new Float32Array(room * STRIDE);
export const buffer = new Float32Array(room * STRIDE);
const lowest = min(...profile.keys()),
  highest = max(...profile.keys());

// Which spiral arm a slot sits on. Neighbours in the 89 family are 55 slots
// apart; in the 144 family, 89 apart.
const arm89 = (j) => ((j % 89) * 34) % 89;
const arm144 = (j) => ((j % 144) * 89) % 144;

// Each one copies its neighbours a moment late, which folds the flock.
const out = [0, 0];
function fold(x, y, k, t, i) {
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
const turnTo = (a, b, f) => a + (((((b - a) % TAU) + TAU * 1.5) % TAU) - Math.PI) * f;

export function arrange(S, L, time, pointer, still) {
  const { W, H, tall, head } = L;
  const { camera: cam, ink, storm, dir, open, planted } = S;
  let nb = 0,
    nf = 0;
  const put = (toFront, x, y, hl, hw, ang, kind, alpha, sheen, c, e) => {
    const b = toFront ? front : behind;
    const o = (toFront ? nf++ : nb++) * STRIDE;
    if (pointer.force > 0.01 && kind !== 1 && kind !== 3) {
      const dx = x - pointer.x,
        dy = y - pointer.y,
        d = sqrt(dx * dx + dy * dy);
      if (d < pointer.reach) {
        const f = (1 - d / pointer.reach) ** 2 * pointer.force * pointer.reach * 0.42;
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

  // The flower fills from the middle, so its first seeds are drawn large.
  const filled = planted ? max(S.plant, 9) : SEEDS,
    scale = head.r / sqrt(filled),
    seedL = min(scale * 1.02, head.r * 0.2),
    seedW = seedL * 0.6;
  if (S.bloom > 0.01 || (S.gust > 0 && S.gust < 1)) {
    for (let m = 0; m < PETALS; m++) {
      const inner = m >= 21,
        a = (SEEDS + m) * GOLDEN + (inner ? 0.02 : 0),
        r1 = hash(m + 700),
        r2 = hash(m + 1300),
        g = clamp((S.gust - r1 * 0.45) / 0.55);
      const grown = S.gust > 0 ? 1 : smooth(clamp(S.bloom * 1.5 - r1 * 0.5));
      let long = head.r * (inner ? 0.235 : 0.275) * (0.84 + 0.32 * r2) * grown,
        wide = head.r * (inner ? 0.09 : 0.1) * (0.85 + 0.3 * r1) * (0.4 + 0.6 * grown);
      if (long < 0.5 || g >= 1) continue;
      const bend = (r2 - 0.5) * 0.24 + (still ? 0 : 0.018 * sin(time * 0.9 + m * 1.7));
      let x = head.x + sin(a) * head.r * 0.955 + sin(a + bend) * long * 0.96,
        y = head.y - cos(a) * head.r * 0.955 - cos(a + bend) * long * 0.96,
        ang = a - TAU / 4 + bend;
      if (g > 0) {
        x += g * g * W * (0.5 + r2 * 0.6);
        y += g * g * H * (r1 - 0.45) * 0.8 + sin(g * 9 + m) * 0.03 * H * g;
        ang += g * (5 + 7 * r2);
        wide *= 0.35 + 0.65 * abs(cos(g * 11 + m));
      }
      const shade = inner ? 1 : 0.86;
      put(true, x, y, long, wide, ang, 1, 1 - smooth((g - 0.75) / 0.25), inner ? 0.35 : 0.1, [ink.tip[0] * shade, ink.tip[1] * shade * (0.93 + 0.1 * r1), ink.tip[2] * shade], ink.root);
    }
  }
  const cushion = planted ? clamp((S.plant - 200) / 900) * (1 - smooth(S.leaving / 1.3)) : 0;
  if (cushion > 0.01)
    put(true, head.x, head.y, head.r * 1.02, head.r * 1.02, 0, 3, cushion, 0, ink.edge.map((v, k) => mix(v, ink.ring[k], 0.32)), ink.edge);

  const X = (at) => cam.x + (at - cam.bar) * cam.bw,
    Y = (tick) => cam.y - (tick - cam.tick) * dir * cam.th;

  // Candles: hollow when price rose, solid when it fell, and still moving while
  // the bar is open.
  if (S.candles > 0.01 && S.at > 0) {
    const wide = max(cam.bw * 0.35, 0.8),
      // Too narrow for an outline: let the colour speak.
      edge = cam.bw < 5 ? 0 : max(1, min(1.6, cam.bw * 0.14));
    for (let i = 0; i < min(bars.length, S.at); i++) {
      const x = X(i + 0.5);
      if (x < cam.x - cam.bw || x > W + 20) continue;
      const live = i + 1 > S.at,
        c = live ? forming(S.at) : bars[i],
        rose = c.up === dir > 0,
        solid = S.candles * smooth((S.at - i) / 0.7) * smooth((x - cam.x + cam.bw) / (cam.bw * 2)),
        top = min(Y(c.open), Y(c.close)),
        tall2 = max(abs(Y(c.open) - Y(c.close)), 1.4);
      const body = rose ? ink.up : ink.down,
        line = storm > 0.5 || !edge ? body : ink.edge;
      put(true, x, (Y(c.high) + Y(c.low)) / 2, max(edge * 0.55, 0.45), max(abs(Y(c.high) - Y(c.low)) / 2, 0.7), 0, 5, solid, 0, line, line);
      put(true, x, top + tall2 / 2, wide, tall2 / 2, 0, 5, solid, edge, body, line);
    }
  }

  // The profile grows out from the left edge of the session. At the end of the
  // day it tips over and lands on the horizon as two hills with a pass between.
  const ch = CELL * cam.th,
    tip = (S.fallen * TAU) / 4,
    rows = highest - lowest,
    middle = (highest + lowest) / 2;
  const across = mix(ch, ((tall ? 0.94 : 0.8) * W) / rows, S.fallen),
    pile = mix(((tall ? 0.2 : 0.165) * W) / widest, ((tall ? 0.2 : 0.3) * H) / widest, S.fallen);
  const px = mix((tall ? 0.012 : 0.022) * W, W / 2, S.fallen),
    py = mix(Y(middle * CELL), S.line, S.fallen) - sin(S.fallen * Math.PI) * 0.15 * H;
  const held = study[clamp(floor(S.at) - 3, 0, bars.length - 1)];
  const ring = L.ring.r * (still ? 0.86 : 0.74 + 0.26 * S.breath);
  const [fx, fy, fr, fk] = S.flock;
  const wing = tall ? 3.7 : clamp(H * 0.0062, 4.6, 7);
  const colour = [0, 0, 0];

  for (let j = 0; j < SEEDS; j++) {
    const i = SEEDS - 1 - j,
      h1 = hash(i + 40),
      h2 = hash(i * 2 + 77),
      f = sqrt((j + 0.5) / SEEDS),
      a = j * GOLDEN;

    // In the flock.
    const ux = sin(a) * f,
      uy = -cos(a) * f;
    fold(ux, uy, fk, time + 0.06, i);
    const nx = out[0],
      ny = out[1];
    fold(ux, uy, fk, time, i);
    let x = fx + out[0] * fr * 1.55,
      y = fy + out[1] * fr,
      ang = Math.atan2((ny - out[1]) * fr, (nx - out[0]) * fr * 1.55 + 0.02 * fr * 0.06);
    let hl = wing * (0.62 + 0.3 * h2),
      hw = wing * (0.85 + 0.45 * h2),
      kind = 4,
      alpha = 1,
      ahead = true,
      sheen = still ? 0.5 : 0.18 + 0.8 * sin(time * (8 + 5 * h1) + h1 * 40);
    for (let k = 0; k < 3; k++) colour[k] = ink.bird[k];
    const go = (tx, ty, tl, tw, ta, e) => {
      x = mix(x, tx, e);
      y = mix(y, ty, e);
      hl = mix(hl, tl, e);
      hw = mix(hw, tw, e);
      ang = turnTo(ang, ta, e);
      if (e > 0.6) kind = 0;
    };

    // Landing as a trade.
    const p = i < TRADES && S.t < 84 ? prints[i] : null; // earliest first
    const went = p ? clamp((S.trades - i) / S.window) * (1 - smooth(clamp((S.lift - h1 * 1.5 - 0.8 * (1 - p.rank / widest)) / 1.5))) : 0;
    if (went > 0) {
      const e = smooth(went),
        sent = p.trapped ? smooth(clamp(S.ahead * 2.2 - 1.2 + 0.2 * h1)) : smooth(clamp((S.filed - p.bar - p.u - 1.1 - h2 * 0.8) / 2.6)),
        buying = p.buy === dir > 0;
      // First where the trade was done.
      let tx = X(p.bar + 0.5 + p.col * 0.62),
        ty = Y(p.tick),
        ta = (-TAU / 4) * (p.buy ? 1 : -1) * dir;
      // Anyone who sold the failed low is stuck there until they have to buy.
      const out2 = p.trapped ? smooth(clamp(S.ahead * 2 - 0.35 * h1)) * (1 - sent) : 0;
      if (out2 > 0) {
        tx = mix(tx, X(S.at + 0.5 - h2 * 1.6), out2);
        ty = mix(ty, Y(S.now) + (h1 - 0.5) * 0.05 * H, out2);
      }
      if (sent > 0) {
        const v = (p.row - middle) * dir * across,
          s = (p.rank + 0.5) * pile;
        tx = mix(tx, px - v * sin(tip) + s * cos(tip), sent);
        ty = mix(ty, py - v * cos(tip) - s * sin(tip), sent) - (S.fallen > 0 ? 0 : sin(sent * Math.PI) * (h1 - 0.5) * 0.09 * H);
        ta = turnTo(ta, (-TAU / 4) * dir - tip, sent);
      }
      const arc = sin(went * Math.PI) * (0.02 + 0.08 * storm),
        turn = i * 0.05 + time * 1.4 * storm;
      const grain = min(cam.bw * 0.24, 3.4);
      go(tx, ty, mix(grain * 1.5, across * 0.48, sent), mix(grain * 0.9, min(pile, across) * 0.47, sent), ta, e);
      x += cos(turn) * arc * H * (0.35 + h1);
      y += sin(turn) * arc * H * (0.35 + h2) * 0.8;
      // In the profile: value in one colour, the rest in the other, and the
      // busiest price lit.
      const upper = S.poc.next > 0.5 && p.row >= later.low && p.row <= later.high,
        inside = upper || (p.row >= held.low && p.row <= held.high),
        most = abs(p.row * CELL - S.poc.tick) < CELL * 0.6 || (S.poc.next > 0.5 && p.row === later.poc);
      for (let k = 0; k < 3; k++) {
        const done = buying ? ink.up[k] : ink.down[k],
          filed = most ? ink.most[k] : inside ? ink.value[k] : ink.rest[k];
        colour[k] = mix(colour[k], mix(done, filed, sent) * (0.94 + 0.1 * h1), e);
      }
      sheen = mix(sheen, 0.3, e);
      // A trade gives way to the candle it helped to make.
      alpha = mix(1, 0.9, e) * (p.trapped || S.lift > 0 ? 1 : 1 - 0.75 * sin(clamp(sent * 1.4) * Math.PI) * (1 - sent));
      if (p.trapped && sent < 0.6 && e > 0.8) {
        // Hot and stuck, then swept up with the price that is hurting them.
        const pulse = 0.85 + 0.15 * sin(time * 6 + i);
        hl *= 1.25 * pulse;
        hw *= 1.25 * pulse;
        colour[0] = 1;
        colour[1] = mix(0.24, 0.66, out2);
        colour[2] = mix(0.1, 0.2, out2);
        alpha = 1;
      }
    }

    // Planted, one golden turn after another.
    if (planted) {
      const near = sqrt((j + 0.5) / filled),
        count = S.plant * (1 + 0.17 * smooth((S.t - 75) / 1.6));
      const e = smooth(clamp((count - j) / max(1, S.plant * 0.16))),
        gone = smooth(clamp((S.leaving - h1 * 1.5 - (1 - f) * 1.2) / 1.6));
      if (e > 0 && gone < 1) {
        const home = (1 - gone) * e,
          open3 = min(1, near * 3),
          heart = smooth(clamp(1 - near / 0.36) * 1.5),
          rim = smooth((near - 0.66) / 0.24);
        go(head.x + sin(a) * near * head.r, head.y - cos(a) * near * head.r, seedL * (0.78 + 0.22 * open3), seedW * (0.8 + 0.2 * open3), a - TAU / 4, home);
        kind = home > 0.4 ? 0 : 4;
        const shine = still ? 0.35 : 0.5 + 0.5 * sin(a * 13 - near * 9 - time * 0.7);
        sheen = mix(sheen, 0.12 + 0.6 * shine * shine, home);
        // Its rim is made of spirals: 89 one way, 144 the other.
        let lit = 0,
          dim = 1;
        if (near > 0.5 && S.families[0] + S.families[1] > 0.001) {
          const show = smooth((near - 0.5) / 0.1),
            one = arm89(j) % 2 === 0 && arm89(j) < S.families[0] * 90 ? show * (1 - S.families[1] * 0.999) : 0,
            two = arm144(j) % 2 === 0 && arm144(j) < S.families[1] * 145 ? show * S.families[1] : 0;
          lit = max(one, two) * 0.85;
          dim = 1 - 0.4 * show * max(S.families[0], S.families[1]) * (1 - max(one, two));
        }
        for (let k = 0; k < 3; k++) {
          const full = mix(mix(ink.ring[k], ink.heart[k], heart), ink.rim[k], rim) * (0.9 + 0.2 * h1);
          colour[k] = mix(colour[k], mix(full, [1, 0.93, 0.6][k], lit) * dim, home);
        }
      }
    }

    // A star, or for a few of them a light along the shore.
    const star = S.lights >= 0 ? smooth(clamp((S.lights - h1 * 2.2) / 1.8)) : 1 - smooth(clamp((S.dawn - 0.8 - h1 * 3) / 2.4));
    if (star > 0) {
      const low = h2 < 0.07,
        drift = still ? 0 : time,
        pulse = 0.5 + 0.5 * sin(drift * (0.7 + h1 * 1.2) + i);
      const sx = hash(i + 1500) * W + (low ? 0.012 * W * sin(drift * 0.5 + i) : 0),
        sy = low ? S.line - (0.002 + 0.05 * hash(i + 2500) + 0.006 * sin(drift * 0.7 + i * 2)) * H : pow(hash(i + 2500), 1.2) * 0.76 * H;
      const size = low ? 5 + 7 * h1 : 1.3 + 5.4 * pow(h1, 9) + h2 * 1.2;
      x = mix(x, sx, star);
      y = mix(y, sy, star);
      hl = mix(hl, size, star);
      hw = mix(hw, size, star);
      if (star > 0.75) {
        kind = 2;
        alpha = low ? 0.15 + 0.8 * pulse * pulse : 0.34 + 0.4 * pulse;
        ahead = low;
      }
      if (low) for (let k = 0; k < 3; k++) colour[k] = mix(colour[k], [1, 0.76, 0.3][k], star);
    }

    // Or a breath.
    if (open > 0 && j < GUIDE) {
      const spin = a + (still ? 0 : time * 0.035),
        r = ring * (0.76 + 0.24 * (j / GUIDE)) + (still ? 0 : sin(5 * a + time * 0.5) * ring * 0.008),
        e = smooth(clamp(open * 1.35 - 0.35 * h1));
      x = mix(x, L.ring.x + sin(spin) * r, e);
      y = mix(y, L.ring.y - cos(spin) * r, e);
      hl = mix(hl, ring * 0.021, e);
      hw = mix(hw, ring * 0.0125, e);
      ang = turnTo(ang, spin - TAU / 4, e);
      if (e > 0.3) kind = 0;
      alpha = mix(alpha, 1, e);
      sheen = mix(sheen, 0.3, e);
      ahead = true;
      const warm = j % 5 === 1 ? e * 0.9 : 0;
      for (let k = 0; k < 3; k++) colour[k] = mix(mix(colour[k], [0.96, 0.95, 0.84][k], e), [1, 0.74, 0.32][k], warm);
    }
    if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
    put(ahead, x, y, max(hl, 0.7), max(hw, 0.6), ang, kind, alpha, sheen, colour, ink.edge);
  }
  buffer.set(behind.subarray(0, nb * STRIDE), 0);
  buffer.set(front.subarray(0, nf * STRIDE), nb * STRIDE);
  return { behind: nb, count: nb + nf };
}
