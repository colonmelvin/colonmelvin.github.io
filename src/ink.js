import { TAU, GOLDEN, MINOR, abs, sin, cos, min, max, floor, sqrt, clamp, mix, smooth, step, random, hash } from "./math.js";
import { CELL, LEG, MARK, RANGE, TRADES, bars, forming, later, reading, study } from "./session.js";
import { BARS, COLUMNS, DAY, TICKS, climb, ranges } from "./terrain.js";
import { PETALS, START, gold, petal } from "./crowd.js";
import { PLANTED, PULLED } from "./film.js";
// Lines drawn over the picture: the three seeds and what became of them, the
// lightning, the ladder of light, the climb the camera backs out of, and the
// five stars that bend into a circle. No labels.
export const LADDER = [0, 0.382, 0.5, 0.618, 1];

// A bolt is a price path in a hurry: broken in half again and again, each half
// pushed aside a little less than the last, with smaller bolts off the side.
function forge(seed) {
  const roll = random(seed),
    paths = [];
  (function strike(a, b, sway, rounds, weight) {
    let pts = [a, b];
    for (let k = 0; k < rounds; k++) {
      const next = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1],
          q = pts[i];
        next.push([(p[0] + q[0]) / 2 + (roll() - 0.5) * sway, (p[1] + q[1]) / 2 + (roll() - 0.5) * sway * 0.35], q);
      }
      pts = next;
      sway *= 0.56;
    }
    paths.push({ pts, weight });
    if (weight > 0.3)
      for (let i = 4; i < pts.length - 4; i++)
        if (roll() < 0.11) {
          const long = (0.1 + roll() * 0.24) * weight,
            side = roll() < 0.5 ? -1 : 1;
          strike(pts[i], [pts[i][0] + side * long * (0.5 + roll()), pts[i][1] + long * (0.7 + roll() * 0.5)], long * 0.4, 4, weight * 0.45);
        }
  })([0, 0], [0, 1], 0.36, 7, 1);
  return paths;
}
const bolts = [forge(77), forge(1203)];
const SUPPORT = [56, 170, 130],
  RESISTANCE = [146, 96, 196];
const tint = (a, b, f, alpha) => `rgba(${a.map((v, i) => Math.round(mix(v, b[i], f)))},${alpha})`;

// What a trader would have on the screen, each reading only as far as price
// has gone: the zones, VWAP with its deviations, and the point of control.
function studies(g, S, L, X, Y) {
  const { W, tall } = L,
    { camera: cam, storm, at, chart } = S,
    edge = max(cam.edge - cam.bw, 0);
  // The readings belong to the sky. They stop at the water.
  g.save();
  g.beginPath();
  g.rect(0, 0, W, S.line);
  g.clip();
  for (const { at: [low, high], from, on, side } of S.zones) {
    if (on < 0.01) continue;
    // Strongest at the edge price comes to first, like a bank of mist, and
    // thinner on the far side.
    const x = max(X(from), edge),
      top = min(Y(low), Y(high)),
      deep = abs(Y(high) - Y(low)),
      strength = on * mix(0.36, 0.27, storm),
      n = 24;
    for (let i = 0; i < n; i++) {
      const f = smooth((i + 1) / n),
        a = x + (W * 0.12 * i) / n,
        wash = g.createLinearGradient(0, top, 0, top + deep);
      wash.addColorStop(0, tint(RESISTANCE, SUPPORT, side, strength * f * mix(0.4, 1, side)));
      wash.addColorStop(1, tint(RESISTANCE, SUPPORT, side, strength * f * mix(1, 0.4, side)));
      g.globalAlpha = 1;
      g.fillStyle = wash;
      g.fillRect(a, top, i === n - 1 ? W - a : (W * 0.12) / n, deep);
    }
  }

  if (S.poc.on > 0.01) {
    const across = (tick, on) => {
      g.globalAlpha = on * mix(0.5, 0.8, storm);
      g.strokeStyle = tint(S.ink.most.map((v) => v * 255), [0, 0, 0], 0, 1);
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo((tall ? 0.012 : 0.022) * W, Y(tick));
      g.lineTo(mix(edge, W * 0.985, on), Y(tick));
      g.stroke();
    };
    across(S.poc.tick, S.poc.on);
    if (S.poc.next > 0.01) across(later.poc * CELL, S.poc.on * S.poc.next);
  }

  if (chart > 0.01 && at > 2) {
    const line = (m) => {
      g.beginPath();
      for (let i = 1; i + 1 <= min(at, bars.length); i++) if (X(i + 1) > edge) g.lineTo(X(i + 1), Y(study[i].vwap + m * study[i].dev));
      const r = reading(at);
      if (at < bars.length) g.lineTo(X(at), Y(r.vwap + m * r.dev));
    };
    const calm = [12, 66, 78],
      loud = [205, 218, 255];
    g.strokeStyle = tint(calm, loud, storm, 1);
    for (const m of [-2, -1, 1, 2]) {
      g.globalAlpha = chart * (abs(m) === 1 ? 0.42 : 0.55);
      g.lineWidth = abs(m) === 1 ? 1 : 1.2;
      g.setLineDash(abs(m) === 1 ? [2, 5] : []);
      line(m);
      g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = chart;
    g.strokeStyle = tint(calm, [255, 226, 140], storm, 1);
    g.lineWidth = tall ? 1.8 : 2.4;
    line(0);
    g.stroke();
  }
  g.restore();

  // Bought at the high or sold at the low, with nobody left on the other side.
  // It gets hot in there.
  [[MARK.peek + 0.6, RANGE.high + 1], [MARK.fail + 0.6, RANGE.low]].forEach(([b, v], k) => {
    if (S.heat[k] < 0.01) return;
    const x = X(b),
      y = Y(v),
      far = (tall ? 40 : 70) * (0.7 + 0.3 * S.heat[k]) * (1 + 0.06 * sin(S.t * 6)),
      glow = g.createRadialGradient(x, y, 0, x, y, far);
    glow.addColorStop(0, "rgba(255,84,30,.62)");
    glow.addColorStop(0.35, "rgba(255,84,30,.26)");
    glow.addColorStop(1, "rgba(255,84,30,0)");
    g.globalAlpha = S.heat[k];
    g.fillStyle = glow;
    g.fillRect(x - far, y - far, far * 2, far * 2);
  });
}

// A trade is a seed, put in at its entry. The root goes down to the stop, to
// the tick, so its length is what being wrong costs, and it burns like a fuse:
// the ember is where price is, and the charred part is as bad as it has been.
// If the ember gets to the tip the plant is gone. If it does not, there is a
// leaf at every multiple of that length, and at the target it flowers. The tip
// and the bud are fixed when the seed goes in, and neither is ever moved.
const HAIRS = Array.from({ length: 13 }, (_, i) => ({
  at: 0.1 + 0.062 * i,
  side: sin((i + 1) * GOLDEN) > 0 ? 1 : -1,
  long: (0.1 + 0.2 * hash(i + 31)) * (1 - 0.045 * i),
  drop: 0.1 + 0.12 * hash(i + 57),
}));
function plant(g, S, L, q, k, X, Y, time) {
  const age = S.t - PLANTED[k],
    since = S.t - PULLED[k];
  if (age < 0 || S.t > 84) return;
  const done = since >= 0,
    lost = done && !q.paid,
    storm = S.storm,
    x = X(q.x),
    y0 = Y(q.entry),
    unit = Y(q.entry) - Y(q.stop), // one R, signed the way the plant grows
    R = abs(unit),
    up = Math.sign(unit),
    size = clamp(R / 110, 0.14, 1.25),
    seen = 1 - (q.paid ? step(80, 83.4, S.t) : step(65.8, 67.4, S.t));
  if (x < S.camera.edge - 30 && !q.paid) return;
  let best = q.entry,
    worst = q.entry;
  for (let i = floor(q.bar); i <= min(floor(S.at), floor(q.out), bars.length - 1); i++) {
    const b = i === floor(S.at) ? forming(S.at) : bars[i],
      fresh = i === floor(q.bar);
    best = max(best, fresh ? b.close : b.high);
    worst = min(worst, fresh ? b.close : b.low);
  }
  const now = done ? (q.paid ? q.aim : q.stop) : S.now,
    steps = (q.aim - q.entry) / q.risk,
    grown = ((min(best, q.aim) - q.entry) / q.risk) * smooth(age / 0.8),
    char = lost ? 1 : clamp((q.entry - worst) / q.risk),
    heat = clamp((q.entry - now) / q.risk),
    root = smooth(age / 0.9),
    wilt = lost ? smooth(since / 1.1) : 0;
  const day = [40, 92, 70],
    lit = [172, 216, 134],
    dry = [120, 84, 54],
    green = (f, a = 1) => tint(day.map((v, i) => mix(v, lit[i], max(storm, S.night) * 0.9)), dry, f, a);

  // A target on the far side of the water is one nobody can see yet.
  const inSight = smooth((S.line - Y(q.aim) - 0.02 * L.H) / (0.03 * L.H));
  // The bracket: in, wrong, and paid. The lines reach past price for as long as
  // the orders are working.
  const live = done ? 1 - smooth(since / (q.paid ? 1.8 : 0.9)) : smooth(age / 0.5);
  if (live > 0.01) {
    const start = X(min(S.at, q.out)),
      end = min(start + (L.tall ? 0.2 : 0.1) * L.W, L.W);
    const rule = (v, rgb, alpha, width, dash) => {
      const ink = g.createLinearGradient(start, 0, end, 0);
      ink.addColorStop(0, `rgba(${rgb},1)`);
      ink.addColorStop(1, `rgba(${rgb},0)`);
      g.globalAlpha = live * alpha;
      g.strokeStyle = ink;
      g.lineWidth = width;
      g.setLineDash(dash);
      g.beginPath();
      g.moveTo(x, Y(v));
      g.lineTo(mix(x, end, smooth(age / 0.8)), Y(v));
      g.stroke();
      g.setLineDash([]);
    };
    rule(q.stop, storm > 0.5 ? "255,120,88" : "206,52,26", 0.95, lost ? 1.6 + 3 * (1 - clamp(since / 0.5)) : 1.7, [7, 5]);
    rule(q.entry, storm > 0.5 ? "255,242,203" : "18,54,63", 0.6, 1.2, []);
    rule(q.aim, storm > 0.5 ? "255,211,107" : "176,110,0", 0.8 * inSight, done && q.paid ? 1.5 + 3 * (1 - clamp(since / 0.7)) : 1.5, []);
  }

  g.save();
  g.lineCap = g.lineJoin = "round";
  const bend = (s) => (sin(s * 6.1 + k * 2.1) + 0.5 * sin(s * 13.7 + k)) * 3 * size * s * (1 - s) * 2.4,
    tap = (a, b, width, taper = 0.45) => {
      for (let i = 0; i < 14; i++) {
        const s = mix(a, b, i / 14),
          e = mix(a, b, (i + 1) / 14);
        g.lineWidth = max(0.8, width * mix(1, taper, s));
        g.beginPath();
        g.moveTo(x + bend(s), y0 - unit * s);
        g.lineTo(x + bend(e), y0 - unit * e);
        g.stroke();
      }
    };
  // Red is what is at risk. Once it has paid, nothing is.
  const alive = tint(storm > 0.5 ? [255, 111, 76] : [205, 54, 25], [112, 92, 60], q.paid && done ? smooth(since / 2.2) : 0, 1),
    ash = storm > 0.5 ? "#6d4a55" : "#43231d",
    rest = seen * (0.95 - 0.25 * (done ? smooth(since / 2) : 0));
  g.globalAlpha = rest;
  if (lost) {
    // It goes all at once, then cools to a mark: how far, and where it ended.
    const f = clamp(since / 1.3);
    g.strokeStyle = alive;
    tap(0, 1, 2.6 * size, 0.7);
    if (f < 1) {
      g.strokeStyle = "#ff8a3a";
      g.globalAlpha = 0.5 * (1 - f) ** 2;
      tap(0, 1, 13 * size, 0.8);
      g.strokeStyle = "#fff0c4";
      g.globalAlpha = (1 - f) ** 2;
      tap(0, 1, 3.4 * size, 0.9);
      const y = Y(q.stop),
        far = R * (0.35 + 0.5 * f),
        burst = g.createRadialGradient(x, y, 0, x, y, far);
      burst.addColorStop(0, "rgba(255,226,160,.95)");
      burst.addColorStop(0.3, "rgba(255,118,46,.5)");
      burst.addColorStop(1, "rgba(255,90,40,0)");
      g.globalAlpha = (1 - f) ** 1.6;
      g.fillStyle = burst;
      g.fillRect(x - far, y - far, far * 2, far * 2);
      g.fillStyle = "#ff7a34";
      for (let i = 0; i < 18; i++) {
        const a = hash(i + 50 * k) * TAU,
          v = (0.25 + hash(i + 90)) * R * 0.75 * (1 - (1 - f) ** 3);
        g.beginPath();
        g.arc(x + cos(a) * v, y + sin(a) * v * 0.75 + f * f * 26 * size, (2.6 - 1.7 * f) * size, 0, TAU);
        g.fill();
      }
    }
    g.globalAlpha = rest * smooth(since / 0.6);
    g.strokeStyle = alive;
    g.lineWidth = max(1.2, 2.4 * size);
    g.beginPath();
    g.moveTo(x - 8 * size, Y(q.stop));
    g.lineTo(x + 8 * size, Y(q.stop));
    g.stroke();
  } else {
    // Fine roots off the main one. None of them goes deeper than the stop.
    for (const h of HAIRS) {
      const f = clamp((root - h.at) / 0.3);
      if (f <= 0) continue;
      const sx = x + bend(h.at),
        sy = y0 - unit * h.at,
        ex = sx + h.side * R * h.long * f,
        ey = y0 - unit * min(0.97, h.at + h.drop * f);
      g.strokeStyle = h.at < char ? ash : alive;
      g.lineWidth = max(0.7, 1.35 * size * (1 - 0.4 * h.at));
      g.beginPath();
      g.moveTo(sx, sy);
      g.bezierCurveTo(sx + (ex - sx) * 0.45, sy - unit * 0.012, ex - (ex - sx) * 0.12, mix(sy, ey, 0.45), ex, ey);
      const fx = mix(sx, ex, 0.62),
        fy = mix(sy, ey, 0.36);
      if (h.long > 0.13) {
        g.moveTo(fx, fy);
        g.quadraticCurveTo(fx + h.side * R * 0.02, fy - unit * 0.05 * f, fx + h.side * R * 0.035 * f, y0 - unit * min(0.97, h.at + h.drop * 0.36 + 0.09 * f));
      }
      g.stroke();
    }
    g.strokeStyle = alive;
    if (root > char) tap(char, root, 3.6 * size);
    g.strokeStyle = ash;
    if (char > 0) tap(0, min(char, root), 3 * size, 0.7);
    if (heat > 0.015 && !done) {
      const s = heat,
        ex = x + bend(s),
        ey = y0 - unit * s,
        flick = 0.86 + 0.14 * sin(time * 17 + k) * sin(time * 7.3),
        far = (15 + 17 * heat) * size * flick,
        glow = g.createRadialGradient(ex, ey, 0, ex, ey, far);
      glow.addColorStop(0, "rgba(255,240,190,1)");
      glow.addColorStop(0.16, "rgba(255,196,90,.95)");
      glow.addColorStop(0.4, "rgba(255,104,36,.5)");
      glow.addColorStop(1, "rgba(255,80,30,0)");
      g.globalAlpha = seen;
      g.fillStyle = glow;
      g.fillRect(ex - far, ey - far, far * 2, far * 2);
      g.fillStyle = "#ffb347";
      for (let i = 0; i < 5; i++) {
        const f = (time * (1.1 + 0.5 * hash(i + 8)) + hash(i + 3)) % 1;
        g.globalAlpha = seen * (1 - f) * heat;
        g.beginPath();
        g.arc(ex + (hash(i + 21) - 0.5) * 34 * size * f, ey - 30 * size * f, 1.5 * size * (1 - 0.5 * f), 0, TAU);
        g.fill();
      }
    }
  }

  // The stem, as high as price has been.
  const wind = sin(time * 1.1 + k) * (0.012 + 0.03 * storm) + sin(time * 2.7 + k * 3) * 0.018 * storm,
    long = max(grown, 0.12 * smooth(age / 0.6)),
    lean = (n) => (n / 4) ** 2 * R * 4 * wind + wilt * R * 0.5 * (n / max(long, 0.2)) ** 2,
    high = (n) => y0 + unit * n * (1 - 0.72 * wilt),
    left = 1 - (lost ? smooth((since - 0.7) / 1.4) : 0);
  // Where it means to flower, a closed bud. The way there is only pencilled in.
  const flower = q.paid && done ? smooth((since - 0.05) / 1) : 0,
    cx = x + lean(steps) * clamp(grown / steps),
    cy = Y(q.aim),
    r = R * 0.31 * mix(0.42, 1, flower),
    hope = smooth((age - 0.3) / 0.9) * (lost ? 1 - smooth(since / 0.7) : 1) * inSight;
  if (flower < 1 && hope > 0.01) {
    g.strokeStyle = storm > 0.5 ? "#d9e9a8" : "#2c6b4f";
    g.globalAlpha = seen * hope * 0.55;
    g.lineWidth = max(1, 1.7 * size);
    g.setLineDash([0.1, 7]);
    g.beginPath();
    g.moveTo(x + lean(long), high(long) + up * 4);
    g.lineTo(cx, cy - up * r * 0.8);
    g.stroke();
    g.setLineDash([]);
  }
  if (left > 0.01) {
    g.strokeStyle = green(wilt);
    g.globalAlpha = left * seen;
    for (let i = 0; i < 16; i++) {
      g.lineWidth = max(0.9, mix(5, 2.8, i / 16) * size);
      g.beginPath();
      g.moveTo(x + lean((long * i) / 16), high((long * i) / 16));
      g.lineTo(x + lean((long * (i + 1)) / 16), high((long * (i + 1)) / 16));
      g.stroke();
    }
    const leaf = (n, side, length, open, droop) => {
      if (open < 0.02) return;
      const bx = x + lean(n),
        by = high(n),
        a = (side > 0 ? 0 : Math.PI) + side * up * (0.42 - droop) + wind * 2,
        l = length * open,
        tx = bx + cos(a) * l,
        ty = by + sin(a) * l,
        nx = -sin(a) * l * 0.27,
        ny = cos(a) * l * 0.27;
      g.fillStyle = green(wilt * 0.9);
      g.globalAlpha = left * seen;
      g.beginPath();
      g.moveTo(bx, by);
      g.bezierCurveTo(bx + (tx - bx) * 0.25 + nx, by + (ty - by) * 0.25 + ny, bx + (tx - bx) * 0.65 + nx, by + (ty - by) * 0.65 + ny, tx, ty);
      g.bezierCurveTo(bx + (tx - bx) * 0.65 - nx, by + (ty - by) * 0.65 - ny, bx + (tx - bx) * 0.25 - nx, by + (ty - by) * 0.25 - ny, bx, by);
      g.fill();
      if (size > 0.4) {
        g.strokeStyle = storm > 0.5 ? "rgba(30,70,50,.6)" : "rgba(225,240,190,.55)";
        g.lineWidth = 1.1 * size;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(mix(bx, tx, 0.86), mix(by, ty, 0.86));
        g.stroke();
      }
    };
    // Two small ones to begin with, whatever happens next.
    const first = smooth((age - 0.35) / 0.7);
    if (grown < 0.94) for (const side of [-1, 1]) leaf(long, side, R * 0.16, first * (1 - smooth((grown - 0.6) / 0.34)), -0.2 + wilt);
    // Then one for every R, each a golden turn round the stem from the last.
    for (let n = 1; n <= min(floor(steps + 0.001) - (q.paid ? 1 : 0), floor(grown + 0.001)); n++) {
      const turn = sin(n * GOLDEN),
        open = smooth((grown - n) / 0.16 + 0.1),
        back = q.paid && !done ? smooth((q.entry + n * q.risk - S.now) / (q.risk * 0.7)) * 0.55 : 0;
      leaf(n, turn >= 0 ? 1 : -1, R * (0.5 + 0.16 * abs(turn)), open, back);
      g.globalAlpha = seen * open * 0.85 * left;
      g.strokeStyle = storm > 0.5 ? "#fff2cb" : "#12363f";
      g.lineWidth = max(0.8, 1.5 * size);
      g.beginPath();
      g.moveTo(x + lean(n) - 7 * size, high(n));
      g.lineTo(x + lean(n) + 7 * size, high(n));
      g.stroke();
    }
  }

  if (flower < 1 && hope > 0.01) {
    // Petals folded to a point, held by the sepals.
    const e = r * 1.15;
    g.save();
    g.translate(cx, cy);
    g.scale(e, -up * e);
    g.globalAlpha = seen * hope * (1 - flower);
    g.fillStyle = "#ffc93a";
    g.beginPath();
    g.moveTo(-0.42, 0.1);
    g.bezierCurveTo(-0.5, -0.5, -0.16, -0.8, 0, -1.22);
    g.bezierCurveTo(0.16, -0.8, 0.5, -0.5, 0.42, 0.1);
    g.fill();
    g.fillStyle = storm > 0.5 ? "#8fc274" : "#2f6f51";
    g.beginPath();
    g.moveTo(0, 0.62);
    g.bezierCurveTo(-0.55, 0.55, -0.66, 0.05, -0.56, -0.62);
    g.lineTo(-0.27, -0.12);
    g.lineTo(0, -0.7);
    g.lineTo(0.27, -0.12);
    g.lineTo(0.56, -0.62);
    g.bezierCurveTo(0.66, 0.05, 0.55, 0.55, 0, 0.62);
    g.fill();
    g.restore();
  }
  if (flower > 0.01) {
    const halo = g.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 4.4);
    halo.addColorStop(0, "rgba(255,220,120,.75)");
    halo.addColorStop(1, "rgba(255,220,120,0)");
    g.globalAlpha = seen * flower * (1 - 0.72 * smooth((since - 0.9) / 2.4));
    g.fillStyle = halo;
    g.fillRect(cx - r * 4.4, cy - r * 4.4, r * 8.8, r * 8.8);
    g.globalAlpha = seen;
    for (let m = 0; m < 34; m++) {
      const inner = m >= 13,
        l = r * (inner ? 1.05 : 1.2) * (0.86 + 0.28 * hash(m + 700)) * flower;
      g.save();
      g.translate(cx, cy);
      g.rotate(m * GOLDEN);
      g.fillStyle = inner ? "#ffc93a" : "#f3a51c";
      g.beginPath();
      g.ellipse(0, -(r * 0.62 + l * 0.42), r * 0.16, l * 0.52, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    g.fillStyle = "#3a1608";
    g.beginPath();
    g.arc(cx, cy, r * 0.72 * flower, 0, TAU);
    g.fill();
    if (size > 0.3)
      for (let j = 0; j < 89; j++) {
        const d = sqrt((j + 0.5) / 89) * r * 0.66 * flower;
        g.fillStyle = j < 21 ? "#ffcf4a" : j < 55 ? "#c9641c" : "#f29a22";
        g.beginPath();
        g.arc(cx + sin(j * GOLDEN) * d, cy - cos(j * GOLDEN) * d, r * 0.036, 0, TAU);
        g.fill();
      }
  }
  g.restore();
  g.globalAlpha = 1;
}

// Seen from above: the wings go forward to the wrist and sweep back to a point.
const lead = (w, beat) => 0.34 + 0.3 * step(0, 0.42, w) - 1.5 * max(0, w - 0.4) ** 1.25 - beat * 0.34 * w * w,
  chord = (w) => mix(0.62, 0.02, w ** 0.72),
  WING = Array.from({ length: 12 }, (_, i) => 0.13 + (0.87 * i) / 11);
function bird(g, { long, span, beat }) {
  const half = [
    [0.94, 0],
    [0.72, 0.1],
    ...WING.map((w) => [lead(w, beat), w]),
    ...WING.slice().reverse().map((w) => [lead(w, beat) - chord(w), w]),
    [-0.42, 0.08],
    [-0.98, 0.21],
  ];
  g.beginPath();
  for (const [x, y] of half) g.lineTo(x * long, y * span);
  for (const [x, y] of half.reverse()) g.lineTo(x * long, -y * span);
  g.closePath();
}
export function drawInk(g, S, L, { cycle, row, time = 0, still = false }) {
  const { W, H, tall, frame } = L,
    { camera: cam, dir, head } = S;
  g.clearRect(-20, -20, W + 40, H + 40);
  g.lineCap = g.lineJoin = "round";
  const X = (bar) => cam.x + (bar - cam.bar) * cam.bw,
    Y = (tick) => cam.y - (tick - cam.tick) * dir * cam.th;
  const line = (...p) => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  };

  if (S.at > 0 && S.t < 68) studies(g, S, L, X, Y);

  // The day's own line, then the longer climb it was the first stroke of, and
  // the one that was the first stroke of. The same five levels hold every time.
  if (S.line_.on > 0.01) {
    const { on, more, z, measure } = S.line_,
      from = dir > 0 ? 0 : 0.5,
      px = (m) => cam.x + (m - from) * BARS * cam.bw,
      py = (h) => cam.y - (dir > 0 ? h : h - 1) * TICKS * cam.th;
    if (measure > 0.01) {
      const base = L.shore + 4,
        x0 = dir > 0 ? frame.x0 : frame.x1,
        beat = Math.exp(-(((z - Math.round(z)) / 0.09) ** 2)) * (z > 0.5 ? 1 : 0);
      g.strokeStyle = "#fff2cb";
      for (const v of LADDER) {
        const key = v === 0.382;
        g.globalAlpha = measure * (key ? 0.42 + 0.5 * beat : 0.2 + 0.34 * beat);
        g.lineWidth = key ? 1.5 + beat : 1;
        const y = base - frame.h * (dir > 0 ? v : 1 - v),
          w = (frame.x1 - frame.x0) * measure;
        line(x0, y, x0 + w, y);
      }
    }
    const trace = (a, b, colour, width, alpha) => {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.globalAlpha = alpha;
      g.beginPath();
      for (const p of climb) {
        if (p.x < a) continue;
        if (p.x > b || px(p.x) > W + 60) break;
        if (px(p.x) > -60) g.lineTo(px(p.x), py(p.y));
      }
      g.stroke();
    };
    const pale = step(68, 72, S.t);
    if (more > 0.01) trace(from + DAY * 0.999, 1, "#ffe2a4", 1.4, more * 0.75);
    trace(from, from + DAY * 1.001, tint([14, 58, 66], [255, 211, 107], pale, 1), mix(3, 2, clamp(z / 2)), on);
  }

  if (S.at > 0) TRADES.forEach((q, k) => plant(g, S, L, q, k, X, Y, time));

  // A new low in price, and not in the crowd. Two threads from the last low
  // they made together: one goes down with price, the other to the flock.
  if (S.parting.on > 0.01) {
    const { on, draw } = S.parting,
      gap = 10,
      a = [X(MARK.dip + 0.6), Y(-14) + gap * dir],
      b = [X(MARK.fail + 0.55), Y(LEG.low) + gap * dir],
      f = S.flock.path[0],
      c = [f[0] - S.flock.size * 0.9, f[1] + S.flock.size * 0.55 * dir];
    for (const [end, colour] of [[b, "#12363f"], [c, "#12363f"]]) {
      g.strokeStyle = g.fillStyle = colour;
      g.globalAlpha = on * 0.95;
      g.lineWidth = 2.6;
      line(a[0], a[1], mix(a[0], end[0], draw), mix(a[1], end[1], draw));
      g.beginPath();
      g.arc(mix(a[0], end[0], draw), mix(a[1], end[1], draw), 4, 0, TAU);
      g.fill();
    }
    g.beginPath();
    g.arc(a[0], a[1], 4, 0, TAU);
    g.fill();
  }

  if (S.bolt) {
    const { i, glow, grow } = S.bolt,
      x = X(S.at) + (i ? -0.13 : 0.05) * W,
      tall2 = S.line + 6;
    for (const [wide, alpha, colour] of [[15, 0.1, "#b9c8ff"], [6, 0.28, "#d7dcff"], [2.1, 1, "#fffdf2"]]) {
      g.strokeStyle = colour;
      for (const { pts, weight } of bolts[i]) {
        g.globalAlpha = glow * alpha * (0.35 + 0.65 * weight);
        g.lineWidth = wide * (0.35 + 0.65 * weight);
        g.beginPath();
        for (const [bx, by] of pts) {
          if (by > grow) break;
          g.lineTo(x + bx * tall2 * 0.62 + (1 - by) * 0.07 * W, by * tall2 - 4);
        }
        g.stroke();
      }
    }
  }

  // Each pullback, measured in light while it is still deciding.
  for (const { from: low, to: high, bars: [b0, b1], hit, on, draw, touch } of S.ladders) {
    if (on < 0.01) continue;
    const level = (v) => Y(high - (high - low) * v);
    g.strokeStyle = g.fillStyle = S.storm > 0.4 ? "#fff2cb" : "#12363f";
    LADDER.forEach((v, i) => {
      const d = smooth(clamp(draw * 2.2 - 0.6 - i * 0.16)),
        key = v === 0.382;
      if (d <= 0) return;
      g.globalAlpha = on * (key ? 0.6 + 0.4 * touch : 0.32);
      g.lineWidth = key ? 1.6 + 1.2 * touch : 1;
      line(X(b0), level(v), mix(X(b0), X(b1), d), level(v));
    });
    if (touch > 0) {
      const x = X(hit),
        y = level(0.382);
      g.globalAlpha = on * touch * (1 - touch * 0.5);
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(x, y, 6 + 16 * touch, 0, TAU);
      g.stroke();
    }
  }

  // Five stars, spaced like the ladder. Their line bends until its ends meet,
  // and .382 of it is the first light over the ridge.
  if (max(S.stars.on, S.stars.lines * S.stars.petals) > 0.01 && S.open < 0.99) {
    const { on, lift, bend, arc, turns, petals, lines } = S.stars,
      n = 160,
      up = 0.36 * H,
      foot = mix(L.shore + 4, (tall ? 0.42 : 0.5) * H, lift),
      wide = frame.x1 - frame.x0,
      col = mix(dir > 0 ? frame.x0 + wide / 2 : frame.x1 + wide / 2, (tall ? 0.2 : 0.255) * W, lift),
      long = mix(mix(frame.h, up, lift), TAU * head.r, bend),
      top = [mix(col, head.x + sin(START) * head.r, bend), mix(foot - mix(frame.h, up, lift), head.y - cos(START) * head.r, bend)];
    const pts = [[...top, 0]];
    for (let i = 0; i < n; i++) {
      const a = mix(TAU / 4, START, bend) + TAU * bend * ((i + 0.5) / n),
        p = pts.at(-1);
      pts.push([p[0] + (cos(a) * long) / n, p[1] + (sin(a) * long) / n, a]);
    }
    g.save();
    if (row && bend > 0) {
      // Behind the mountain, and the ones behind that.
      g.beginPath();
      g.moveTo(0, 0);
      for (let i = 0; i < COLUMNS; i += 4) {
        let top = S.ridge.base - S.ridge.size * row[i];
        ranges.forEach((far, k) => {
          const { layer, view } = S.hills[k];
          top = min(top, layer[0] - layer[1] * far[Math.round(clamp((i / (COLUMNS - 1) - 0.5) * view[0] + 0.5 + view[1]) * (COLUMNS - 1))]);
        });
        g.lineTo((i / (COLUMNS - 1)) * W, top);
      }
      g.lineTo(W, 0);
      g.closePath();
      g.clip();
    }
    const alpha = on * (1 - S.open),
      run = (a, b) => {
        g.beginPath();
        for (let i = Math.round(a * n); i <= Math.round(b * n); i++) g.lineTo(pts[i][0], pts[i][1]);
        g.stroke();
      };
    // Petals, each where one of the lines pointed.
    if (petals * lines > 0.01) {
      g.strokeStyle = "#ffd98a";
      g.lineWidth = tall ? 0.9 : 1;
      g.lineJoin = "round";
      for (let m = 0; m < PETALS; m++) {
        const out = smooth(clamp(petals * 2.2 - (m / PETALS) * 1.2));
        if (out < 0.02) continue;
        const p = petal(m, head, out, still ? 0 : 0.012 * sin(time * 0.6 + m * 1.7)),
          [c, s] = [cos(p.ang), sin(p.ang)];
        g.beginPath();
        for (let k = -12; k <= 12; k++) {
          const u = 1 - abs(k) / 12,
            along = (2 * u - 1) * p.long,
            half = max(0, sin(Math.PI * u ** 0.66)) ** 0.8 * (1 - 0.12 * u) * p.broad * (k < 0 ? -1 : 1),
            x = p.x + c * along - s * half - head.x,
            y = p.y + s * along + c * half - head.y,
            off = max(1, head.r / Math.hypot(x, y)); // never inside the circle
          g.lineTo(head.x + x * off, head.y + y * off);
        }
        g.globalAlpha = lines * out * (1 - S.open) * (p.inner ? 0.5 : 0.32);
        g.stroke();
      }
    }
    g.strokeStyle = "#fff6d6";
    g.globalAlpha = alpha * 0.34;
    g.lineWidth = 1.2;
    run(0, 1);
    if (arc > 0) {
      g.strokeStyle = "#ffc24a";
      g.globalAlpha = alpha * arc * 0.95;
      g.lineWidth = mix(3, 2.2, petals * lines);
      run(0, MINOR);
      // The first few turns, and where each one points.
      g.lineWidth = 1.1;
      for (let j = 0; j < min(13, turns); j++) {
        g.globalAlpha = alpha * arc * 0.5 * clamp(turns - j) * (1 - clamp((turns - j - 6) / 5));
        line(head.x, head.y, head.x + sin(START + j * GOLDEN) * head.r, head.y - cos(START + j * GOLDEN) * head.r);
      }
    }
    LADDER.forEach((v, i) => {
      if (i === 4 && bend > 0.96) return;
      const [x, y] = pts[Math.round(v * n)],
        r = v === 0.382 || v === 0 ? 11 : 8,
        glow = g.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, "rgba(255,250,226,1)");
      glow.addColorStop(0.2, "rgba(255,244,204,.8)");
      glow.addColorStop(1, "rgba(255,236,170,0)");
      g.globalAlpha = alpha;
      g.fillStyle = glow;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    });
    g.restore();
  }

  // The gold one, over everything, and where it has just been. No zone or candle
  // ever hides it.
  if (S.one.bird > 0.01 && S.open < 0.99) {
    const pose = gold(S, L, time, still),
      { x, y } = S.one,
      on = S.one.bird * (1 - S.open),
      far = pose.long * 4.4,
      halo = g.createRadialGradient(x, y, 0, x, y, far);
    halo.addColorStop(0, "rgba(255,205,92,.8)");
    halo.addColorStop(0.35, "rgba(255,190,70,.3)");
    halo.addColorStop(1, "rgba(255,180,60,0)");
    g.lineCap = "butt";
    g.strokeStyle = S.storm > 0.5 || S.night > 0.5 ? "#ffd36b" : "#ef8a00";
    for (let i = 2; i < S.trail.length - 1; i++) {
      g.globalAlpha = 0.62 * (1 - i / S.trail.length) ** 1.4 * S.one.bird * (1 - S.open);
      g.lineWidth = 2.6 * (1 - (i / S.trail.length) * 0.7);
      line(...S.trail[i], ...S.trail[i + 1]);
    }
    g.globalAlpha = on * (0.35 + 0.5 * max(S.storm, S.night));
    g.fillStyle = halo;
    g.fillRect(x - far, y - far, far * 2, far * 2);
    g.save();
    g.translate(x, y);
    g.rotate(pose.faces);
    bird(g, pose);
    g.lineJoin = "round";
    g.globalAlpha = on * mix(0.85, 0.4, S.storm);
    g.strokeStyle = "#0b1f28";
    g.lineWidth = max(1.3, pose.long * 0.15);
    g.stroke();
    g.globalAlpha = on;
    g.fillStyle = tint(pose.colour.map((v) => v * 255), [0, 0, 0], 0, 1);
    g.fill();
    g.restore();
  }

  if (S.open > 0.01) {
    const { x, y } = L.ring,
      r = L.ring.r * 1.07;
    g.strokeStyle = "#fff2cb";
    g.globalAlpha = S.open * 0.3;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
    if (cycle > 0) {
      g.globalAlpha = S.open;
      g.strokeStyle = "#ffcf62";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * cycle);
      g.stroke();
      g.fillStyle = "#ffe9ae";
      g.beginPath();
      g.arc(x + sin(TAU * cycle) * r, y - cos(TAU * cycle) * r, 4, 0, TAU);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}
