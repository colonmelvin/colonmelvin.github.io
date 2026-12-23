import { TAU, GOLDEN, sin, cos, min, max, floor, clamp, mix, smooth, step, round } from "./math.js";
import { LEG, MARK, bars, profile, CELL } from "./session.js";
import { child } from "./terrain.js";
// Lines drawn by hand over the seeds: the ladder, the circle it bends into,
// and the strokes that become a mountain.
export const LADDER = [0, 0.382, 0.5, 0.618, 1];
const FACE = '"Federo", "Alegreya Sans", sans-serif';

export function drawInk(g, S, L, { ink, faint, cycle, ring }) {
  const { W, H, tall } = L;
  const { camera: cam, dir, sun } = S;
  g.clearRect(0, 0, W, H);
  g.lineCap = "round";
  g.lineJoin = "round";
  g.strokeStyle = ink;
  g.fillStyle = ink;
  g.textBaseline = "middle";
  const X = (bar) => cam.x + (bar - cam.bar) * cam.bw,
    Y = (tick) => cam.y - (tick - cam.tick) * dir * cam.th;
  const line = (...p) => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  };
  const size = tall ? 16 : max(17, min(22, W * 0.0135));
  g.font = `400 ${size}px ${FACE}`;

  if (S.trail > 0.01) {
    g.globalAlpha = 0.62 * S.trail;
    g.lineWidth = tall ? 1.3 : 1.8;
    g.beginPath();
    bars.forEach((b, i) => {
      if (i <= S.at) g.lineTo(X(i), Y(b.close));
    });
    if (!tall) g.stroke();
    {
      const w = S.shelf.w,
        reach = (a, b) => S.shelf.x - max(...[...profile].filter(([r]) => r * CELL >= a && r * CELL <= b).map(([, n]) => n)) * w - 16;
      g.textAlign = "right";
      g.globalAlpha = S.trail;
      g.fillText("agreed", reach(-6, 6), Y(0));
      g.fillText("in a hurry", reach(66, 90), Y(78));
      g.fillText("agreed again", reach(104, 112), Y(108) + (dir > 0 ? 1 : -1) * size * 2.1);
    }
  }

  // The retracement: from the end of the push back toward its start.
  const spine = X(MARK.first + 0.62),
    level = (v) => Y(LEG.high - (LEG.high - LEG.low) * v);
  if (S.ladder.on > 0.01) {
    const from = X(MARK.fail - 0.6),
      to = X(MARK.second + (tall ? 1.4 : 2.4));
    LADDER.forEach((v, i) => {
      const d = smooth(clamp(S.ladder.draw * 2.2 - 0.6 - i * 0.16));
      if (d <= 0) return;
      const key = v === 0.382;
      g.globalAlpha = S.ladder.on * (key ? 1 : 0.55);
      g.lineWidth = key ? 2.6 : 1.2;
      line(from, level(v), mix(from, to, d), level(v));
      g.globalAlpha = S.ladder.on * d * (key ? 1 : 0.75);
      g.textAlign = "right";
      g.fillText(v === 0 || v === 1 ? String(v) : String(v).slice(1), from - 10, level(v));
    });
    const dot = step(0.7, 0.95, S.ladder.draw);
    if (dot > 0) {
      g.globalAlpha = S.ladder.on * dot;
      g.beginPath();
      g.arc(X(MARK.hold), Y(LEG.pullback), 6 * dot, 0, TAU);
      g.fill();
    }
  }
  if (S.curl.on > 0.01) {
    const { bend, arc } = S.curl;
    const long = mix((LEG.high - LEG.low) * cam.th, TAU * sun.r, bend);
    const n = 160,
      drawn = S.s < 6.4 ? smooth(S.ladder.draw * 2) : 1;
    let x = mix(spine, sun.x, bend),
      y = mix(level(0), sun.y - sun.r, bend);
    const pts = [[x, y, 0]];
    for (let i = 0; i < n; i++) {
      const a = (TAU / 4) * dir * (1 - bend) + TAU * bend * ((i + 0.5) / n);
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
    g.lineWidth = 2.6;
    run(1 - drawn, 1);
    if (bend > 0) {
      g.lineWidth = 7;
      g.lineCap = "butt";
      run(0, LADDER[1] * smooth(bend * 1.4));
      g.lineCap = "round";
      const show = step(0.05, 0.3, bend);
      LADDER.slice(0, 4).forEach((v) => {
        const [px, py, a] = pts[round(v * n)];
        const nx = sin(a),
          ny = -cos(a),
          key = v === 0.382;
        g.globalAlpha = S.curl.on * show * (key ? 1 : 0.7);
        g.lineWidth = key ? 3.4 : 1.6;
        line(px - nx * 9, py - ny * 9, px + nx * 11, py + ny * 11);
        const label = v ? String(v).slice(1) : "0";
        g.textAlign = nx > 0.35 ? "left" : nx < -0.35 ? "right" : "center";
        g.fillText(label, px + nx * 22, py + ny * 22);
      });
    }
    if (arc > 0.01) {
      // Each turn, and the seed it leaves behind.
      const rays = min(floor(S.plant), 21),
        fade = 1 - step(8, 60, S.plant);
      g.lineWidth = 1.6;
      g.globalAlpha = S.curl.on * arc * max(fade, 0);
      line(sun.x, sun.y, sun.x, sun.y - sun.r);
      for (let j = 1; j <= rays; j++) line(sun.x, sun.y, sun.x + sin(j * GOLDEN) * sun.r, sun.y - cos(j * GOLDEN) * sun.r);
      if (rays < 1) line(sun.x, sun.y, sun.x + sin(GOLDEN) * sun.r, sun.y - cos(GOLDEN) * sun.r);
      g.globalAlpha = S.curl.on * arc * (1 - step(3, 10, S.plant));
      g.lineWidth = 2.2;
      g.beginPath();
      g.arc(sun.x, sun.y, sun.r * 0.3, -TAU / 4, GOLDEN - TAU / 4);
      g.stroke();
      g.font = `400 ${size * 1.9}px ${FACE}`;
      g.textAlign = "left";
      g.fillText("137.5°", sun.x + sun.r * 0.35, sun.y - sun.r * 0.1);
    }
  }

  if (S.stroke > 0.01) {
    const l = min(floor(S.rounds), child.length - 2),
      f = smooth(S.rounds - l),
      pts = child[l + 1];
    const { base, height, zoom, shift } = S.own;
    const px = (u) => ((u - 0.5 - shift) / zoom + 0.5) * W;
    const on = clamp((S.s - 7.99) / 0.14);
    g.globalAlpha = S.stroke;
    g.lineWidth = mix(3.6, 1.2, clamp(S.rounds / 5));
    g.beginPath();
    for (const p of pts) {
      if (p.x > on * 1.001) break;
      g.lineTo(px(p.x), base - height * mix(p.flat, p.y, f));
    }
    g.stroke();
  }

  if (ring > 0.01) {
    const { x, y } = L.ring,
      r = L.ring.r * 1.07;
    g.strokeStyle = faint;
    g.globalAlpha = ring * 0.3;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
    if (cycle > 0) {
      g.globalAlpha = ring;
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
