import { TAU, GOLDEN, MINOR, sin, cos, pow, floor, max, min, sqrt, abs, clamp, mix, smooth, hash } from "./math.js";
import { SEEDS, CELL, bars, forming, later, prints, profile, study, widest } from "./session.js";
import { STRIDE } from "./stage.js";
import { worn } from "./terrain.js";
// 2,584 seeds and the birds that carry them. The seeds play everything else:
// the flower at sunrise, the trades, the ground at dusk, the stars. Nobody is
// ever added, and nobody is in charge. One bird is gold, and it is the one to
// watch.
export const BIRDS = 233;
// A phone has room for this many before they stop being birds.
const FEW = 144;
export const PETALS = 55;
const GUIDE = 987,
  TRADED = prints.length,
  GOLD = SEEDS - 1,
  room = SEEDS + PETALS + bars.length * 2 + 260;
const behind = new Float32Array(room * STRIDE),
  front = new Float32Array(room * STRIDE);
export const buffer = new Float32Array(room * STRIDE);
// How much of a hill each trade is, row by row.
const share = new Map([...profile].map(([row, n]) => [row, worn(row) / n]));
const lowest = min(...profile.keys()),
  highest = max(...profile.keys()),
  span = highest - lowest,
  middle = (highest + lowest) / 2;
// Where the circle starts, so that its first .382 sits level over the ridge.
export const START = -TAU * MINOR * 0.5;
// At the end of the day the same flower is drawn in stars. Most of them fill it,
// one goes to the tip of each petal, and the rest stay in the sky.
const HEART = 2071,
  DRAWN = HEART + PETALS;
const PALE = [0.96, 0.95, 0.84],
  LAMP = [1, 0.76, 0.3],
  WARM = [1, 0.82, 0.44];

// Its place in the flower, and which bird has it on board. The ones that never
// trade fly the birds. The gold one grew at the very middle.
const slot = Int32Array.from({ length: SEEDS }, (_, i) => ((GOLD - i) * 1597) % SEEDS);
const aboard = (birds) => {
  const pilot = new Int32Array(SEEDS).fill(-1);
  for (let b = 0; b < birds; b++) pilot[TRADED + floor(((b + 0.5) * (GOLD - TRADED)) / birds)] = b;
  return pilot;
};
const crew = aboard(BIRDS),
  few = aboard(FEW);
const bx = new Float32Array(BIRDS),
  by = new Float32Array(BIRDS),
  way = new Float32Array(BIRDS);

// One petal, the same by day as at night. They are a golden angle apart too, so
// each opens where one of the lines in the circle of stars pointed.
export function petal(m, head, grown, sway) {
  const inner = m >= 21,
    r1 = hash(m + 700),
    r2 = hash(m + 1300),
    a = (SEEDS + m) * GOLDEN + START + (inner ? 0.02 : 0),
    bend = (r2 - 0.5) * 0.24 + sway,
    long = head.r * (inner ? 0.235 : 0.275) * (0.84 + 0.32 * r2) * grown,
    broad = head.r * (inner ? 0.09 : 0.1) * (0.85 + 0.3 * r1) * (0.4 + 0.6 * grown),
    x = head.x + sin(a) * head.r * 0.955 + sin(a + bend) * long * 0.96,
    y = head.y - cos(a) * head.r * 0.955 - cos(a + bend) * long * 0.96;
  return { inner, r1, x, y, long, broad, ang: a - TAU / 4 + bend };
}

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
  const jitter = k * 0.16;
  out[0] = x * (1 + 0.45 * k) + (hash(i * 3 + 1) - 0.5) * jitter;
  out[1] = y * (1 + 0.1 * k) + (hash(i * 5 + 2) - 0.5) * jitter;
}
const turnTo = (a, b, f) => a + (((((b - a) % TAU) + TAU * 1.5) % TAU) - Math.PI) * f;
const GOLDS = [1, 0.7, 0.13];
const wingspan = ({ H, tall }) => (tall ? clamp(H * 0.0085, 5, 7.6) : clamp(H * 0.0118, 6, 13));
// How the gold one is holding itself. It beats its wings to stay beside price,
// folds them on the flower, and tumbles when it is stopped out.
export function gold({ one }, L, time, still) {
  const hurt = one.falling,
    full = wingspan(L) * 2.05 * one.size,
    beat = mix(still ? 0.4 : sin(time * (11 + 16 * hurt)) * (0.75 + 0.25 * hurt), 1, one.perched);
  return {
    beat,
    long: full * 0.62,
    span: full * (0.8 + 0.2 * abs(beat)) * (1 - 0.34 * one.perched),
    faces: Math.atan2(one.dy, one.dx + L.W * 0.0011) + hurt * sin(time * 9) * 1.4,
    colour: GOLDS.map((v, k) => mix(v, [1, 0.3, 0.12][k], hurt * 0.75)),
  };
}

export function arrange(S, L, time, pointer, still) {
  const { W, H, tall, wide } = L;
  const { camera: cam, ink, storm, dir, eve, open, head, petals } = S;
  let nb = 0,
    nf = 0,
    scatter = pointer.force > 0.01;
  const put = (toFront, x, y, hl, hw, ang, kind, alpha, sheen, c, e) => {
    const b = toFront ? front : behind;
    const o = (toFront ? nf++ : nb++) * STRIDE;
    if (scatter && kind !== 1 && kind !== 3) {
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

  // The flower comes up behind the mountain, in front of the light.
  const scale = head.r / sqrt(SEEDS),
    seedL = scale * 1.02,
    seedW = seedL * 0.6;
  if (S.bloom > 0.01)
    for (let m = 0; m < PETALS; m++) {
      const { inner, r1, x, y, long, broad, ang } = petal(m, head, smooth(clamp(S.bloom * 1.5 - hash(m + 700) * 0.5)), still ? 0 : 0.018 * sin(time * 0.9 + m * 1.7));
      if (long < 0.5) continue;
      const shade = inner ? 1 : 0.86;
      put(false, x, y, long, broad, ang, 1, 1, inner ? 0.35 : 0.1, [petals.tip[0] * shade, petals.tip[1] * shade * (0.93 + 0.1 * r1), petals.tip[2] * shade], petals.root);
    }
  // At night it gives a little light of its own, more of it on the way in.
  if (S.stars.glow > 0.01) put(false, head.x, head.y, head.r * 2.3, head.r * 2.3, 0, 6, S.stars.glow * (0.26 + 0.2 * S.rest), 0, LAMP, LAMP);
  if (S.cushion > 0.01)
    put(false, head.x, head.y, head.r * 1.02, head.r * 1.02, 0, 3, S.cushion, 0, petals.edge.map((v, k) => mix(v, petals.ring[k], 0.32)), petals.edge);

  const X = (at) => cam.x + (at - cam.bar) * cam.bw,
    Y = (tick) => cam.y - (tick - cam.tick) * dir * cam.th;

  // Candles: hollow when price rose, solid when it fell, and still moving while
  // the bar is open.
  if (S.candles > 0.01 && S.at > 0) {
    const half = max(cam.bw * 0.35, 0.8),
      // Too narrow for an outline: let the colour speak.
      edge = cam.bw < 5 ? 0 : max(1, min(1.6, cam.bw * 0.14));
    for (let i = 0; i < min(bars.length, S.at); i++) {
      const x = X(i + 0.5);
      if (x < cam.edge - cam.bw || x > W + 20) continue;
      const live = i + 1 > S.at,
        c = live ? forming(S.at) : bars[i],
        rose = c.up === dir > 0,
        solid = S.candles * smooth((S.at - i) / 0.7) * smooth((x - cam.edge + cam.bw) / (cam.bw * 2)),
        top = min(Y(c.open), Y(c.close)),
        body = max(abs(Y(c.open) - Y(c.close)), 1.4);
      const fill = rose ? ink.up : ink.down,
        line = storm > 0.5 || !edge ? fill : ink.edge;
      put(true, x, (Y(c.high) + Y(c.low)) / 2, max(edge * 0.55, 0.45), max(abs(Y(c.high) - Y(c.low)) / 2, 0.7), 0, 5, solid, 0, line, line);
      put(true, x, top + body / 2, half, body / 2, 0, 5, solid, edge, fill, line);
    }
  }

  // The flock. A turn starts at the edge nearest price and passes through the
  // rest of it a moment later, so you see it think.
  const birds = tall ? FEW : BIRDS,
    pilot = tall ? few : crew;
  const { path, size, fold: folded } = S.flock,
    wing = wingspan(L);
  for (let b = 0; b < birds; b++) {
    const f = sqrt((b + 0.5) / birds),
      a = b * GOLDEN,
      ux = sin(a) * f,
      uy = -cos(a) * f;
    fold(ux, uy, folded, time + 0.08, b);
    const nx = out[0],
      ny = out[1];
    fold(ux, uy, folded, time, b);
    const late = clamp((0.62 + 0.62 * ux) * 9 + 0.6, 0, 11),
      i = floor(late),
      cx = mix(path[i][0], path[i + 1][0], late - i),
      cy = mix(path[i][1], path[i + 1][1], late - i);
    bx[b] = cx + out[0] * size * 1.62;
    by[b] = cy + out[1] * size;
    way[b] = Math.atan2(((ny - out[1]) * size) / 0.08 + (path[i][1] - path[i + 1][1]) * 10, ((nx - out[0]) * size * 1.62) / 0.08 + (path[i][0] - path[i + 1][0]) * 10 + size * 0.42);
  }

  // The profile grows out from the left edge of the session. At the end of the
  // day it tips over and lands on the horizon as two hills with a pass between.
  const tip = (S.fallen * TAU) / 4,
    across = mix(CELL * cam.th, (wide * W * S.ground.size) / span, S.fallen),
    pile = mix(((tall ? 0.14 : 0.165) * W) / widest, ((tall ? 0.2 : 0.3) * H * S.ground.size) / widest, S.fallen);
  const px = mix((tall ? 0.012 : 0.022) * W, W / 2, S.fallen),
    py = mix(Y(middle * CELL), S.line, S.fallen) - sin(S.fallen * Math.PI) * 0.15 * H;
  const held = study[clamp(floor(S.at) - 3, 0, bars.length - 1)];
  const ring = L.ring.r * (still ? 0.86 : 0.74 + 0.26 * S.breath);
  const colour = [0, 0, 0],
    soil = [0.09, 0.045, 0.14],
    lamp = [1, 0.77, 0.42];

  const resting = !S.planted && S.lights < 0 && S.dawn > 9 && open <= 0;
  for (let i = 0; i < GOLD; i++) {
    const flies = pilot[i],
      p = i < TRADED && S.t > 9 && S.t < 90 ? prints[i] : null, // earliest first
      went = p ? clamp((S.trades - i) / S.window) : 0;
    // On board, with nothing to do yet.
    if (resting && flies < 0 && went <= 0) continue;
    const j = slot[i],
      h1 = hash(i + 40),
      h2 = hash(i * 2 + 77),
      a = j * GOLDEN + START,
      b = flies < 0 ? i % birds : flies;

    // On board, or one of the birds.
    let x = bx[b],
      y = by[b],
      ang = way[b],
      far = hash(b * 3 + 17);
    const beat = still ? 0.5 : sin(time * (9 + 4 * hash(b + 61)) + b * 2.4) * smooth(1.6 * sin(time * 0.8 + b * 1.7) + 1.1);
    let hw = wing * (0.62 + 0.62 * far),
      hl = hw * 0.62,
      kind = 4,
      alpha = flies < 0 ? 0 : 1,
      ahead = true,
      sheen = beat;
    hw *= 0.8 + 0.2 * abs(beat);
    if (flies < 0) (hl = wing * 0.3), (hw = wing * 0.18);
    for (let k = 0; k < 3; k++) colour[k] = mix(ink.bird[k], S.sky.uMid[k], 0.3 * (1 - far));
    const go = (tx, ty, tl, tw, ta, e) => {
      x = mix(x, tx, e);
      y = mix(y, ty, e);
      hl = mix(hl, tl, e);
      hw = mix(hw, tw, e);
      ang = turnTo(ang, ta, e);
      if (e > 0.6 || flies < 0) kind = 0;
    };

    // Dropped as a trade.
    if (went > 0) {
      const e = smooth(went),
        rush = p.trap ? S.ahead[p.trap - 1] : 0,
        sent = p.trap ? smooth(clamp(rush * 2.2 - 1.2 + 0.2 * h1)) : smooth(clamp((S.filed - p.bar - p.u - 1.1 - h2 * 0.8) / 2.6)),
        buying = p.buy === dir > 0;
      // First where the trade was done.
      let tx = X(p.bar + 0.5 + p.col * 0.62),
        ty = Y(p.tick),
        ta = (-TAU / 4) * (p.buy ? 1 : -1) * dir;
      // Whoever bought the failed high or sold the failed low is stuck there
      // until they have to get out.
      const flee = p.trap ? smooth(clamp(rush * 2 - 0.35 * h1)) * (1 - sent) : 0;
      if (flee > 0) {
        tx = mix(tx, X(S.at + 0.5 - h2 * 1.6), flee);
        ty = mix(ty, Y(S.now) + (h1 - 0.5) * 0.05 * H, flee);
      }
      if (sent > 0) {
        const v = (p.row - middle) * dir * across,
          s = (p.rank + 0.5) * mix(pile, share.get(p.row) * S.ground.tall * H, S.dusk.on);
        tx = mix(tx, px - v * sin(tip) + s * cos(tip), sent);
        ty = mix(ty, py - v * cos(tip) - s * sin(tip), sent) - (S.fallen > 0 ? 0 : sin(sent * Math.PI) * (h1 - 0.5) * 0.09 * H);
        ta = turnTo(ta, (-TAU / 4) * dir - tip, sent);
      }
      const arc = sin(went * Math.PI) * (0.02 + 0.08 * storm),
        turn = i * 0.05 + time * 1.4 * storm;
      const grain = clamp(cam.bw * 0.22, 1.2, 3);
      go(tx, ty, mix(grain * 1.5, across * 0.48, sent), mix(grain * 0.9, min(pile, across) * 0.47, sent), ta, e);
      x += cos(turn) * arc * H * (0.35 + h1);
      y += sin(turn) * arc * H * (0.35 + h2) * 0.8;
      // In the profile: value in one colour, the rest in the other, and the
      // busiest price lit.
      const upper = S.poc.next > 0.5 && p.row >= later.low && p.row <= later.high,
        inside = upper || (p.row >= held.low && p.row <= held.high),
        most = abs(p.row * CELL - S.poc.tick) < CELL * 0.6 || (S.poc.next > 0.5 && p.row === later.poc);
      const { on, lit, gone } = S.dusk,
        window = (i * 7919) % 23 === 0;
      for (let k = 0; k < 3; k++) {
        const done = buying ? ink.up[k] : ink.down[k];
        let filed = most ? ink.most[k] : inside ? ink.value[k] : ink.rest[k];
        if (on > 0) filed = mix(mix(filed, soil[k], on), window ? lamp[k] : soil[k], lit);
        colour[k] = mix(colour[k], mix(done, filed, sent) * (0.94 + 0.1 * h1), e);
      }
      sheen = mix(sheen, 0.3, e);
      // A trade gives way to the candle it helped to make, and at dusk to the
      // ground it helped to make.
      alpha = smooth(went * 7) * mix(1, 0.9, e) * (p.trap ? 1 : 1 - 0.75 * sin(clamp(sent * 1.4) * Math.PI) * (1 - sent)) * (1 - gone);
      if (p.trap && sent < 0.6 && e > 0.8) {
        // Hot and stuck, then swept up with the price that is hurting them.
        const pulse = 0.85 + 0.15 * sin(time * 6 + i);
        hl *= 1.4 * pulse;
        hw *= 1.4 * pulse;
        colour[0] = 1;
        colour[1] = mix(0.24, 0.66, flee);
        colour[2] = mix(0.1, 0.2, flee);
        alpha = 1;
      }
    }

    // In the flower, one golden turn after another, until it lets go.
    if (S.planted) {
      const near = sqrt((j + 0.5) / SEEDS),
        gone = smooth(clamp((S.leaving - h1 * 1.4 - (1 - near) * 1.1) / 1.5));
      if (gone < 1) {
        const home = 1 - gone,
          heart = smooth(clamp(1 - near / 0.36) * 1.5),
          rim = smooth((near - 0.66) / 0.24);
        const open3 = min(1, near * 3);
        const off = (S.starry > 0 ? mix(near, sqrt((j + 0.5) / HEART) * 0.95, S.starry) : near) * head.r;
        let hx = head.x + sin(a) * off,
          hy = head.y - cos(a) * off;
        if (S.starry > 0 && j >= HEART && j < DRAWN) {
          const ray = petal(j - HEART, head, 1, 0);
          hx = mix(hx, ray.x + cos(ray.ang) * ray.long * 0.97, S.starry);
          hy = mix(hy, ray.y + sin(ray.ang) * ray.long * 0.97, S.starry);
        }
        if (flies >= 0) {
          const spread = 0.35 + 0.65 * smooth((0.45 - home) / 0.4);
          hl *= spread;
          hw *= spread;
        }
        go(hx, hy, seedL * (0.78 + 0.22 * open3), seedW * (0.8 + 0.2 * open3), a - TAU / 4, home);
        kind = home > 0.4 || flies < 0 ? 0 : 4;
        if (home > 0.4) ahead = false;
        alpha = flies < 0 ? 1 - smooth((gone - 0.7) / 0.3) : 1;
        const shine = still ? 0.35 : 0.5 + 0.5 * sin(a * 13 - near * 9 - time * 0.7);
        sheen = mix(sheen, 0.12 + 0.6 * shine * shine, home);
        // Its rim is made of spirals: 89 one way, 144 the other.
        let lit = 0,
          dim = 1;
        if (near > 0.5 && S.families[0] + S.families[1] > 0.001) {
          const show = smooth((near - 0.5) / 0.1),
            first = arm89(j) % 2 === 0 && arm89(j) < S.families[0] * 90 ? show * (1 - S.families[1] * 0.999) : 0,
            second = arm144(j) % 2 === 0 && arm144(j) < S.families[1] * 145 ? show * S.families[1] : 0;
          lit = max(first, second) * 0.85;
          dim = 1 - 0.4 * show * max(S.families[0], S.families[1]) * (1 - max(first, second));
        }
        for (let k = 0; k < 3; k++) {
          const full = mix(mix(petals.ring[k], petals.heart[k], heart), petals.rim[k], rim) * (0.9 + 0.2 * h1);
          colour[k] = mix(colour[k], mix(full, [1, 0.93, 0.6][k], lit) * dim, home);
        }
        if (S.starry > 0) {
          const dot = j < HEART ? max(1.5, scale * (0.6 + 0.4 * near)) : max(3, scale * 1.5),
            light = j < HEART ? PALE : WARM,
            gleam = still ? 0.6 : 0.5 + 0.5 * sin(a * 13 - near * 9 - time * 0.55);
          hl = mix(hl, dot, S.starry);
          hw = mix(hw, dot, S.starry);
          if (S.starry > 0.5) kind = 2;
          alpha *= mix(1, j < HEART ? 0.5 + 0.5 * gleam * gleam : 1, S.starry);
          for (let k = 0; k < 3; k++) colour[k] = mix(colour[k], mix(light[k], WARM[k], heart), S.starry);
        }
      }
    }

    // A star, or for a few of them a light on the ground the day left, where
    // people agreed. At first light they go in from the middle outwards.
    const since = S.kept && j < DRAWN ? 99 : S.dawn,
      star = S.lights >= 0
        ? smooth(clamp((S.lights - h1 * 2.2) / 1.8))
        : max(j < DRAWN ? 0 : S.starry, 1 - smooth(clamp((since - 2.7 * sqrt(j / SEEDS) - h1 * 0.5) / 2)));
    const low = h2 < 0.07;
    if (star > 0 || (low && S.starry > 0)) {
      const drift = still ? 0 : time,
        pulse = 0.5 + 0.5 * sin(drift * (0.7 + h1 * 1.2) + i),
        wide2 = low ? 3.4 + 4.6 * h1 : 1.3 + 5.4 * pow(h1, 9) + h2 * 1.2;
      let sx = hash(i + 1500) * W,
        sy = pow(hash(i + 2500), 1.2) * 0.76 * H;
      if (low) {
        const q = prints[floor(hash(i + 1500) * TRADED)],
          up = pow(profile.get(q.row) / widest, 0.85) * 0.9;
        sx = W / 2 - (q.row - middle) * eve * ((wide * W * S.ground.size) / span) + (h1 - 0.5) * 8;
        sy = S.line - (0.03 + 0.8 * hash(i + 2500)) * up * S.ground.tall * H;
        // Whoever goes up to the flower leaves the light on.
        const left = S.starry * (1 - smooth((star - 0.75) / 0.25));
        if (left > 0.01) put(true, sx, sy, wide2, wide2, 0, 2, left * (0.25 + 0.7 * pulse * pulse), 0, LAMP, LAMP);
      }
      x = mix(x, sx, star);
      y = mix(y, sy, star);
      hl = mix(hl, wide2, star);
      hw = mix(hw, wide2, star);
      alpha = mix(alpha, 1, smooth(star * 5));
      if (star > 0.75) {
        kind = 2;
        alpha = low ? 0.25 + 0.7 * pulse * pulse : 0.34 + 0.4 * pulse;
        ahead = low;
      }
      for (let k = 0; k < 3; k++) colour[k] = mix(colour[k], low ? LAMP[k] : PALE[k], star);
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
    if (alpha < 0.01 || x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
    put(ahead, x, y, max(hl, 0.7), max(hw, 0.6), ang, kind, alpha, sheen, colour, S.planted && kind < 1 ? petals.edge : ink.edge);
  }

  // The gold one: a light on the hillside, then the seed at the middle of the
  // flower, then a bird. The bird itself is drawn with the lines, over all of
  // this. Here it only leaves its reflection.
  const { one } = S;
  if (one.bird < 1 && one.seed < 1 && open < 0.99) put(true, one.x, one.y, wing * 1.5, wing * 1.5, 0, 2, (1 - one.bird) * (1 - one.seed) * (1 - open), 0, GOLDS, GOLDS);
  if (one.seed > 0 && one.bird < 1) put(false, one.x, one.y, seedL * 1.5, seedW * 1.5, -TAU / 4, 0, one.seed * (1 - one.bird), 0.8, GOLDS, petals.edge);
  if (one.bird > 0.01) {
    const { span, long, faces, beat, colour: c } = gold(S, L, time, still);
    scatter = false;
    put(true, one.x, one.y, long, span, faces, 4, one.bird, beat, c, c);
  }
  buffer.set(behind.subarray(0, nb * STRIDE), 0);
  buffer.set(front.subarray(0, nf * STRIDE), nb * STRIDE);
  return { behind: nb, count: nb + nf };
}
