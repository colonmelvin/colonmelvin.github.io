import { TAU, GOLDEN, MINOR, sin, cos, min, max, floor, round, clamp, mix, smooth, step, random } from "./math.js";
import { LEG, MARK, RANGE, TURNS, bars, forming, later, reading, study } from "./session.js";
import { climb } from "./terrain.js";
// Lines drawn over the picture: the lightning, the ladder of light, the circle
// it becomes, and the climb the camera backs out of. No labels.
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
const CELL = 1.5;

// What a trader would have on the screen, each reading only as far as price
// has gone: the zones, VWAP with its deviations, and the point of control.
function studies(g, S, L, X, Y) {
  const { W, tall } = L,
    { camera: cam, dir, storm, at, chart } = S,
    edge = cam.x - cam.bw;
  const zone = (low, high, from, on, side) => {
    if (on < 0.01) return;
    const x = max(X(from), edge),
      wash = g.createLinearGradient(x, 0, x + W * 0.1, 0),
      strength = on * mix(0.24, 0.32, storm);
    wash.addColorStop(0, tint(RESISTANCE, SUPPORT, side, 0));
    wash.addColorStop(1, tint(RESISTANCE, SUPPORT, side, strength));
    g.globalAlpha = 1;
    g.fillStyle = wash;
    g.fillRect(x, min(Y(low), Y(high)), W - x, Math.abs(Y(high) - Y(low)));
  };
  // Sellers defend the range high until it breaks. Then buyers do.
  const buy = dir > 0 ? 1 : 0;
  zone(RANGE.low - 2.5, RANGE.low + 6, 31, S.zones.low, buy);
  zone(RANGE.high - 5, RANGE.high + 2, 20, S.zones.high, dir > 0 ? S.zones.kept : 1 - S.zones.kept);

  if (S.poc.on > 0.01) {
    const across = (tick, on) => {
      g.globalAlpha = on * 0.85;
      g.strokeStyle = tint(S.ink.most.map((v) => v * 255), [0, 0, 0], 0, 1);
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo((tall ? 0.012 : 0.022) * W, Y(tick));
      g.lineTo(mix(edge, W * 0.985, on), Y(tick));
      g.stroke();
    };
    across(S.poc.tick, S.poc.on);
    if (S.poc.next > 0.01) across(later.poc * CELL, S.poc.on * S.poc.next);
  }

  if (chart > 0.01 && at > 2) {
    // The readings belong to the sky. They stop at the water.
    g.save();
    g.beginPath();
    g.rect(0, 0, W, S.line);
    g.clip();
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
      g.globalAlpha = chart * (Math.abs(m) === 1 ? 0.5 : 0.62);
      g.lineWidth = Math.abs(m) === 1 ? 1 : 1.2;
      g.setLineDash(Math.abs(m) === 1 ? [2, 5] : []);
      line(m);
      g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = chart;
    g.strokeStyle = tint(calm, [255, 226, 140], storm, 1);
    g.lineWidth = tall ? 1.8 : 2.4;
    line(0);
    g.stroke();
    g.restore();
  }

  // Sold at the low with nobody left to sell to. It gets hot in there.
  if (S.heat > 0.01) {
    const x = X(MARK.fail + 0.6),
      y = Y(RANGE.low),
      far = (tall ? 40 : 70) * (0.7 + 0.3 * S.heat) * (1 + 0.06 * Math.sin(S.t * 6)),
      glow = g.createRadialGradient(x, y, 0, x, y, far);
    glow.addColorStop(0, "rgba(255,84,30,.72)");
    glow.addColorStop(0.35, "rgba(255,84,30,.3)");
    glow.addColorStop(1, "rgba(255,84,30,0)");
    g.globalAlpha = S.heat;
    g.fillStyle = glow;
    g.fillRect(x - far, y - far, far * 2, far * 2);
  }

  // The two inflections, measured: what it costs to be wrong, and what it paid,
  // notched in multiples of that cost.
  TURNS.forEach(({ bar, entry, stop, until }, k) => {
    const on = S.turns[k];
    if (on < 0.01 || at < bar) return;
    let best = entry;
    for (let i = floor(bar); i <= min(floor(at), bars.length - 1); i++) {
      const b = i === floor(at) ? forming(at) : bars[i];
      if (i < until) best = max(best, i === floor(bar) ? b.close : b.high);
    }
    const x = X(bar),
      wide = max(X(min(at, until) + 0.5) - x, 2),
      risk = entry - stop;
    g.globalAlpha = on * 0.7;
    g.fillStyle = "#e5432a";
    g.fillRect(x, min(Y(entry), Y(stop)), wide, Math.abs(Y(entry) - Y(stop)));
    g.globalAlpha = on * 0.2;
    g.fillStyle = "#fff2cb";
    g.fillRect(x, min(Y(entry), Y(best)), wide, Math.abs(Y(entry) - Y(best)));
    g.fillRect(x, min(Y(entry), Y(best)), 1.5, Math.abs(Y(entry) - Y(best)));
    g.strokeStyle = "#fff2cb";
    for (let n = 0; entry + n * risk <= best; n++) {
      g.globalAlpha = on * (n ? 0.4 : 1);
      g.lineWidth = n ? 1 : 1.6;
      g.beginPath();
      g.moveTo(x, Y(entry + n * risk));
      g.lineTo(x + wide, Y(entry + n * risk));
      g.stroke();
    }
  });
}

export function drawInk(g, S, L, { cycle }) {
  const { W, H, tall, head } = L,
    { camera: cam, dir } = S;
  g.clearRect(-20, -20, W + 40, H + 40);
  g.lineCap = g.lineJoin = "round";
  const X = (bar) => cam.x + (bar - cam.bar) * cam.bw,
    Y = (tick) => cam.y - (tick - cam.tick) * dir * cam.th;
  const line = (...p) => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  };

  if (S.at > 0 && S.t < 66) studies(g, S, L, X, Y);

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

  // The retracement, in light, while the pullback is still deciding.
  if (S.ladder.on > 0.01) {
    const from = X(MARK.fail - 0.6),
      to = X(MARK.second + 2.4),
      level = (v) => Y(LEG.high - (LEG.high - LEG.low) * v);
    g.strokeStyle = g.fillStyle = "#fff2cb";
    LADDER.forEach((v, i) => {
      const d = smooth(clamp(S.ladder.draw * 2.2 - 0.6 - i * 0.16)),
        key = v === 0.382;
      if (d <= 0) return;
      g.globalAlpha = S.ladder.on * (key ? 0.6 + 0.4 * S.ladder.touch : 0.34);
      g.lineWidth = key ? 1.6 + 1.2 * S.ladder.touch : 1;
      line(from, level(v), mix(from, to, d), level(v));
    });
    const hit = S.ladder.touch;
    if (hit > 0) {
      const x = X(MARK.hold),
        y = Y(LEG.pullback);
      g.globalAlpha = S.ladder.on * hit;
      g.beginPath();
      g.arc(x, y, 4.5, 0, TAU);
      g.fill();
      g.globalAlpha = S.ladder.on * hit * (1 - hit * 0.6);
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(x, y, 6 + 16 * hit, 0, TAU);
      g.stroke();
    }
  }

  g.strokeStyle = "#2a1006";
  if (S.curl.on > 0.01) {
    // One line, bent until its ends meet. .382 of it is the golden angle.
    const { bend, arc, draw } = S.curl,
      n = 160,
      long = mix(head.r * 1.9, TAU * head.r, bend);
    let x = head.x,
      y = mix(head.y - head.r * 0.95, head.y - head.r, bend);
    const pts = [[x, y, 0]];
    for (let i = 0; i < n; i++) {
      const a = (TAU / 4) * (1 - bend) + TAU * bend * ((i + 0.5) / n);
      x += (cos(a) * long) / n;
      y += (sin(a) * long) / n;
      pts.push([x, y, a]);
    }
    const run = (a, b) => {
      g.beginPath();
      for (let i = round(a * n); i <= round(b * n); i++) g.lineTo(pts[i][0], pts[i][1]);
      g.stroke();
    };
    g.globalAlpha = S.curl.on;
    g.lineWidth = 2.4;
    run(0, draw);
    LADDER.forEach((v, i) => {
      const [px, py, a] = pts[round(v * n)],
        key = v === 0.382,
        w = (key ? 13 : 9) * step(v * 0.8, v * 0.8 + 0.2, draw) * (i === 4 ? 1 - bend : 1);
      g.globalAlpha = S.curl.on * (key ? 1 : 0.7);
      g.lineWidth = key ? 3.4 : 1.6;
      if (w > 0.2) line(px - sin(a) * w, py + cos(a) * w, px + sin(a) * w, py - cos(a) * w);
    });
    g.globalAlpha = S.curl.on;
    g.lineWidth = 6.5;
    g.lineCap = "butt";
    if (draw > 0.4) run(0, LADDER[1] * smooth((draw - 0.4) / 0.6));
    g.lineCap = "round";
    if (arc > 0.01) {
      // Each turn, and the seed it leaves behind.
      const rays = min(floor(S.plant), 21);
      g.lineWidth = 1.6;
      g.globalAlpha = S.curl.on * arc * (1 - step(8, 60, S.plant));
      line(head.x, head.y, head.x, head.y - head.r);
      for (let j = 1; j <= max(rays, 1); j++) line(head.x, head.y, head.x + sin(j * GOLDEN) * head.r, head.y - cos(j * GOLDEN) * head.r);
    }
  }

  if (S.zoom.on > 0.01) {
    // Back away. The whole climb turns out to be the first push of a larger
    // one, and that one of a larger one still. Then the other side of it.
    const { draw, z, both } = S.zoom,
      [x0, x1, base, high] = S.own.frame,
      span = mix(S.fall.m, 1, both),
      px = (m) => (x0 + (m / span) * (x1 - x0)) * W,
      py = (v) => (base - (v / S.fall.y) * high) * H;
    const first = 0.5 * MINOR ** 3; // the day itself: .382 of .382 of .382 of the climb
    const trace = (from, to, colour, wide) => {
      g.strokeStyle = colour;
      g.lineWidth = wide;
      g.beginPath();
      for (const p of climb) {
        if (p.x < from) continue;
        if (p.x > to || px(p.x) > W + 60) break;
        g.lineTo(px(p.x), py(p.y));
      }
      g.stroke();
    };
    g.globalAlpha = S.zoom.on;
    if (z > 0) trace(first * 0.999, 1, "#8f3a08", mix(2.8, 1.3, clamp(z / 3)));
    trace(0, z > 0 ? first * 1.001 : first * draw * 1.001, "#2a1006", mix(tall ? 3 : 4, 2.6, clamp(z / 3)));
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
