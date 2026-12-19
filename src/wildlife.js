import {
  TAU,
  phi,
  sin,
  cos,
  abs,
  max,
  min,
  floor,
  clamp,
  mix,
  smooth,
  step,
  hill,
  random,
  hash,
  dot,
} from "./tools.js";
import { closes, snapshot } from "./market.js";
// Run the flock once at a fixed step. Seeking and replay then show the
// same turn, including the delay from the first bird to the last.
let flight = [];
const fps = 30;
function birds({ small, W, H }) {
  const r = random(583),
    n = small ? 22 : 39,
    aspect = W / H;
  const route = [
    [-2, -0.16, 0.47],
    [0, 0.12, 0.365],
    [1.6, 0.218, 0.425],
    [2.61, 0.295, 0.493],
    [4.35, 0.326, 0.365],
    [6, 0.414, 0.421],
    [7.22, 0.467, 0.395],
    [8.23, 0.54, 0.239],
    [9.37, 0.642, 0.192],
    [10.68, 0.712, 0.421],
    [11.79, 0.769, 0.494],
    [13.07, 0.891, 0.258],
    [14.55, 1.07, 0.178],
    [17, 1.44, 0.23],
  ];
  function lead(t, j) {
    let i = 0;
    while (i < route.length - 2 && t > route[i + 1][0]) i++;
    const a = route[max(0, i - 1)][j],
      b = route[i][j],
      c = route[i + 1][j],
      d = route[min(route.length - 1, i + 2)][j],
      u = clamp((t - route[i][0]) / (route[i + 1][0] - route[i][0]));
    return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  }
  let flock = Array.from({ length: n }, (_, i) => ({
    x: -0.19 + r() * 0.17,
    y: 0.37 + r() * 0.16,
    u: 0.095,
    v: 0,
    lag: r() ** 1.3 * 0.94,
    a: i * phi,
    size: 0.54 + r() * 0.96,
  }));
  flight = [];
  for (let frame = -fps * 2; frame <= fps * 17; frame++) {
    const t = frame / fps;
    const next = flock.map((b, i) => {
      let sx = 0,
        sy = 0,
        ux = 0,
        uy = 0,
        weight = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        let a = flock[j],
          dx = b.x - a.x,
          dy = (b.y - a.y) / aspect,
          r = dx * dx + dy * dy;
        if (r > 0.006) continue;
        const sep = small ? 0.024 : 0.014;
        if (r < sep * sep) {
          let k = sep / (Math.sqrt(r) + 0.0002) - 1;
          sx += k * dx;
          sy += k * dy * aspect;
        }
        ux += a.u;
        uy += a.v;
        weight++;
      }
      const l = t - b.lag,
        unfold = hill(6.95, 8.45, 10.7, 12.28, l);
      const angle = b.a + 0.53 * l + 0.9 * unfold;
      let dx = lead(l + 0.26, 1) - b.x + (0.058 + 0.04 * unfold) * sin(angle) * b.size;
      let dy =
        lead(l + 0.26, 2) -
        b.y +
        (0.029 + 0.035 * unfold) * cos(angle) * b.size +
        0.012 * sin(3 * l + i);
      const ax = 13 * dx + 76 * sx - 5 * b.u + (weight ? 2.4 * (ux / weight - b.u) : 0);
      const ay = 14 * dy + 62 * sy - 5 * b.v + (weight ? 2.4 * (uy / weight - b.v) : 0);
      const u = b.u + ax / fps,
        v = b.v + ay / fps;
      return { ...b, u, v, x: b.x + u / fps, y: b.y + v / fps };
    });
    flock = next;
    if (frame >= 0) flight.push(next);
  }
}
function flock(g, t, { px, py, reduced, W, small, H, storm }) {
  if (t >= 17) return;
  const pos = t * fps,
    k = floor(pos),
    f = pos - k;
  g.save();
  g.fillStyle = "#092d2a";
  flight[k].forEach((b, i) => {
    const a = flight[k + 1][i];
    const u = mix(b.x, a.x, f),
      v = mix(b.y, a.y, f);
    if (u < -0.05 || u > 1.05) return;
    const dx = u - 0.5 - px,
      dy = v - 0.5 - py,
      proximity = reduced ? 0 : Math.max(0, 1 - Math.hypot(dx, dy) / 0.15);
    const X = u * W,
      Y = (v + (small ? 0.038 : 0) + Math.sign(dy) * proximity ** 2 * 0.035) * H;
    const size = b.size * (small ? 3.6 : min(8.8, W * 0.0054));
    const beat = sin(i * 6.19 + t * (9.5 + hash(i) * 4) + storm * 0.6);
    const wing = -0.24 + beat * 0.57 * (0.16 + 0.84 * smooth((sin(i + t * 1.92) + 0.6) / 1.27));
    g.save();
    g.globalAlpha = 0.5 + b.size * 0.29;
    g.translate(X, Y);
    g.rotate(b.v * 1.32 + sin(i + t * 1.8) * 0.18);
    g.scale(size, size);
    g.beginPath();
    g.moveTo(-1, wing - 0.19);
    g.quadraticCurveTo(-0.35, -0.46, 0.02, 0.02);
    g.quadraticCurveTo(0.47, -0.5, 1, wing);
    g.quadraticCurveTo(0.36, -0.23, 0.055, 0.27);
    g.lineTo(-0.1, 0.19);
    g.quadraticCurveTo(-0.42, -0.27, -1, wing - 0.19);
    g.fill();
    g.restore();
  });
  g.restore();
}
function leaves(g, t, { W, H, small }) {
  if (t < 6.8 || t > 19) return;
  for (let i = 0; i < (small ? 15 : 31); i++) {
    const f = (t - 6.8 - hash(i + 670) * 5.54) / (2.35 + hash(i + 20) * 4);
    if (f < 0 || f > 1) continue;
    const r = hash(i + 1),
      size = (0.28 + r ** 5) * (small ? 12 : min(24, W * 0.018));
    const x = (-0.1 + 1.2 * f + 0.016 * sin(25 * f + i)) * W;
    const y =
      (0.63 +
        hash(i + 37) * 0.13 -
        (0.12 + 0.35 * hash(i + 16)) * sin(f * Math.PI) +
        0.069 * sin(f * 11 + i) +
        0.018 * cos(22 * f + i)) *
      H;
    const a = f * 11 + i * phi;
    g.save();
    g.translate(x, y);
    g.rotate(0.89 * sin(a) + a * 0.47);
    g.scale(size, size * (0.92 * cos(a * 1.26) + 0.015));
    g.globalAlpha = 0.49 + 0.4 * r;
    g.fillStyle = ["#35543a", "#c5722d", "#8a8b39", "#254137"][i % 4];
    g.beginPath();
    g.moveTo(-1, 0);
    g.bezierCurveTo(-0.45, -0.76, 0.23, -0.49, 1, 0);
    g.quadraticCurveTo(-0.34, 0.95, -1, 0);
    g.fill();
    g.beginPath();
    g.moveTo(-1.24, 0.05);
    g.quadraticCurveTo(-0.18, -0.12, 0.93, 0);
    for (let j = 0; j < 6; j++) {
      const b = -0.78 + j * 0.24;
      for (let sign of [-1, 1]) {
        g.moveTo(b, -0.05);
        g.lineTo(b + 0.26, sign * (0.32 - 0.24 * abs(b)));
      }
    }
    g.strokeStyle = "#f7de87";
    g.lineWidth = 0.028;
    g.stroke();
    g.restore();
  }
}
function glow(g, starlight, x, y, r, a) {
  g.globalAlpha = clamp(a);
  g.drawImage(starlight, x - r, y - r, r * 2, r * 2);
}

// A closing print continues as one light, following the same trajectory
// in reverse when the visitor scrubs back from night.
function lights(g, t, { small, W, H, air, hover, seedSize, portalY, starlight }) {
  const n = small ? 32 : 59,
    dx = (W * 0.825) / n;
  const end = closes.length - 1;
  g.save();
  for (let i = 0; i < n; i++) {
    const a = i * phi + air * 0.24,
      r = Math.sqrt(i) * (small ? 8 : 10),
      k = end - i;
    const release = 22.45 + hash(i + 80) * 2.15;
    const p = step(release, release + 4.75, t);
    const freeX = W * (0.027 + 0.946 * (1 - (i + 0.5) / n)) + sin(air * 0.57 + i) * W * 0.022;
    const freeY = H * (0.665 + hash(i + 419) * 0.205 + 0.022 * sin(i + air * 0.49));
    // As dusk settles, three of the closing prints breathe with the flower.
    const j = i - floor(n / 2),
      guide = abs(j) <= 1;
    const f = hover * (i % 5 === 0 ? 0 : 1);
    let x = freeX,
      y = freeY;
    if (guide) {
      const phase = (air * TAU) / 7.5 - j * 0.34,
        open = 0.5 - 0.5 * cos(phase);
      const dir = -1.44 + j * 1.46 + 0.38 * sin(phase + j * 2) + 0.17 * sin(air * 0.97 + j);
      const reach = seedSize * (0.44 + open * (0.6 + 0.16 * sin(air * 0.31 + j)));
      const gather = step(26.1, 29.6, t);
      x = mix(x, W * 0.5 + cos(dir) * reach, gather);
      y = mix(y, portalY + sin(dir) * reach * 0.77, gather);
    }
    x = mix(x, W * 0.5 + cos(a) * r, f);
    y = mix(y, portalY + sin(a) * r * 0.65, f);
    let pulse = 0.5 + 0.5 * sin(air * (1.29 + hash(i)) + i * 83);
    let intensity = 0.23 + 0.76 * pulse * pulse;
    let radius = 9 + hash(i + 90) * 12;
    if (guide) {
      intensity = 0.67 + 0.33 * pulse;
      radius = 18;
    }
    if (t < release + 4.75) {
      const snap = snapshotAtEnd[i],
        seed = hash(i + 411);
      const u = snap.i - k + snap.p * 0.55 + 0.45 * smooth(snap.p);
      const startX = W * 0.831 - u * dx,
        startY = H * ((small ? 0.568 : 0.565) - (small ? 0.0043 : 0.00485) * closes[k]);
      const fly = sin(Math.PI * p);
      const visibility = step(release - 0.25, release + 0.4, t);
      const hoverEarly = hover * (1 - step(21, 22, t)) * 0.48;
      if (t < release - 0.25) {
        intensity *= 0.027 + 0.91 * hoverEarly;
      } else {
        x = mix(startX, x, p) + sin(p * 7 + i) * W * (0.012 + 0.034 * seed) * fly;
        y = mix(startY, y, p) + cos(i + p * 4) * H * 0.083 * fly;
        if (startX > W * 0.85) {
          x = mix(W * (0.92 + seed * 0.06), freeX, p);
          y = mix(H * (0.26 + seed * 0.18), freeY, p);
        }
        intensity = visibility * mix(0.9, intensity, p);
        radius = mix(6, radius, p);
        if (p < 0.6) {
          g.fillStyle = "#8d482b";
          g.globalAlpha = (1 - step(0.05, 0.6, p)) * intensity;
          dot(g, x, y, 1.56);
        }
        intensity *= step(0.045, 0.45, p);
      }
    }
    glow(g, starlight, x, y, radius, intensity);
  }
  g.restore();
}
const snapshotAtEnd = Array.from({ length: 59 }, (_, i) => snapshot(22.45 + hash(i + 80) * 2.15));

export { birds, flock, leaves, lights };
