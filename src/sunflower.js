import {
  $,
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
  clamp,
  mix,
  step,
  hill,
  random,
  dot,
  tile,
} from "./tools.js";
// The plant is drawn on paper in units of one hundred per flower head.
// Paint it once in each light. The breath stays independent of the gusts.
function washStops(gradient, stops) {
  for (const [f, c] of stops) gradient.addColorStop(f, c);
  return gradient;
}
function inkLine(p, tint, width, draw) {
  p.beginPath();
  draw(p);
  p.strokeStyle = tint;
  p.lineWidth = width;
  p.stroke();
}
function stipple(p, seed, w, h, unit) {
  const img = p.getImageData(0, 0, w * unit, h * unit),
    v = img.data,
    roll = random(seed);
  for (let i = 0; i < v.length; i += 4)
    if (v[i + 3]) {
      const grain = 32 * (roll() + roll() - 1);
      for (let j = 0; j < 3; j++) v[i + j] += grain;
    }
  p.putImageData(img, 0, 0);
}
// Broad, folded leaves, each with its own midrib, side veins and teeth.
function plantPlate(dusk) {
  const p = tile(280, 320, 3),
    roll = random(7239);
  p.translate(140, 10);
  p.lineCap = "round";
  const vein = dusk ? "#98b9a3" : "#e0d07d",
    base = dusk ? "#0b2926" : "#273d21";
  function leaf(rootX, rootY, sign, length, tilt, span, arc, brightness) {
    const side = sign,
      twist = roll() * TAU;
    p.save();
    p.translate(rootX, rootY);
    p.scale(side, 1);
    p.rotate(tilt);
    const rib = (t) =>
      -arc * sin(t * Math.PI) + length * t * t * 0.16 + 1.8 * t * sin(6 * t + twist);
    const spread = (t, s) =>
      span *
      pow(max(0, sin(Math.PI * pow(t, 0.67))), 0.8) *
      (1 - 0.38 * t) *
      (0.97 + 0.085 * sin(12 * t + s + twist) + 0.055 * sin(21 * t - s)) *
      (s === 1 ? 0.78 + 0.26 * cos(twist) : 1 + 0.13 * sin(twist));
    function pos(t, s, edge = 1) {
      const wide = spread(t, s) * edge;
      return [
        length * t - 13 * sin(t * Math.PI) ** 0.4 * (1 - t) * edge + 1.7 * s * edge * sin(t * 5),
        rib(t) + s * wide,
      ];
    }
    p.globalAlpha = brightness;
    for (const s of [1, -1]) {
      const fill = new Path2D();
      fill.moveTo(0, 0);
      for (let i = 0; i < 25; i++) {
        const a = (i + 0.42) / 25,
          u = (i + 1) / 25;
        fill.lineTo(...pos(a, s, 1 + 0.075 * roll()));
        fill.lineTo(...pos(u, s, 0.92 + 0.06 * roll()));
      }
      for (let i = 24; i >= 0; i--) fill.lineTo((i * length) / 25, rib(i / 25) - s * 0.32);
      fill.closePath();
      const lit = s < 0;
      const stripe = p.createLinearGradient(0, -span - arc, 0, span);
      p.fillStyle = washStops(
        stripe,
        dusk
          ? [
              [0, "#73938a"],
              [0.31, lit ? "#325548" : "#244640"],
              [0.56, "#183a35"],
              [1, "#07211f"],
            ]
          : [
              [0, "#c8bf62"],
              [0.23, lit ? "#90a24e" : "#6f8741"],
              [0.55, lit ? "#496533" : "#435b31"],
              [1, "#132e24"],
            ],
      );
      p.fill(fill);
      p.save();
      p.clip(fill);
      for (let i = 0; i < 11; i++) {
        const t = i / 13.4,
          e = min(1, t + 0.18 + roll() * 0.13),
          x = t * length;
        const [ex, ey] = pos(e, s, 1.16);
        const line = new Path2D();
        line.moveTo(x, rib(t));
        line.quadraticCurveTo(x + length * 0.18, rib(t) - s * 1.4, ex, ey);
        p.lineWidth = 1.25;
        p.strokeStyle = "#09221955";
        p.stroke(line);
        p.lineWidth = 0.19 + roll() * 0.31;
        p.strokeStyle = vein + "82";
        p.stroke(line);
        for (let j = 1; j <= 4; j++) {
          const f = 0.2 * j;
          const [bx, by] = pos(min(0.99, t + 0.31 * f), s, f);
          inkLine(p, vein + "45", 0.17, (l) => {
            l.moveTo(bx - 6, by - s * 1.7);
            l.lineTo(bx + 2, by + s * 3.8);
          });
        }
      }
      p.restore();
      p.lineWidth = 0.38;
      p.strokeStyle = s < 0 ? vein + "aa" : "#111f16aa";
      p.stroke(fill);
    }
    inkLine(p, vein + "ba", 0.66, (l) => {
      for (let i = 0; i <= 32; i++) l.lineTo((i * length) / 32, rib(i / 32));
    });
    p.restore();
  }
  const center = (y) => 0.4 + 14 * sin(y * 0.014) - 0.045 * y + 1.2 * cos(y * 0.047);
  leaf(center(117) - 19, 126, -1, 91, 0.09, 24, 10, 0.68);
  leaf(center(145) + 15, 154, 1, 75, -0.18, 26, 8, 0.54);
  // Stem, with a narrow sunlit edge and down along the sides.
  const thick = (y) => 2.4 + min(0.013 * y, 1.8);
  for (let i = 0; i < 28; i++) {
    const f = i / 27;
    p.beginPath();
    for (let y = 0; y <= 305; y += 3) p.lineTo(center(y) + thick(y) * (f * 2 - 1), y);
    p.lineWidth = 0.69;
    p.strokeStyle = base;
    p.stroke();
    p.strokeStyle = vein;
    p.globalAlpha =
      (dusk ? 0.63 : 1) * (0.11 + 0.65 * exp(-(((f - 0.19) / 0.155) ** 2)) + 0.19 * roll());
    p.stroke();
    p.globalAlpha = 1;
  }
  for (let i = 0; i < 150; i++) {
    const s = roll() > 0.58 ? 1 : -1,
      y = roll() * 175,
      x = center(y) + s * thick(y);
    inkLine(p, vein + "80", 0.22, (l) => {
      l.moveTo(x, y);
      l.lineTo(x + s * (0.44 + roll()), y - 0.65 - roll() * 2);
    });
  }
  for (const [y, sign, len, rise] of [
    [117, -1, 19, 9],
    [99, 1, 19, -10],
    [69, -1, 22, -3],
    [145, 1, 15, 9],
  ]) {
    const x = center(y),
      a = x + sign * len,
      b = y + rise;
    for (const [color, w, off] of [
      [base, 3, 0],
      [vein + "aa", 0.86, -1],
    ]) {
      inkLine(p, color, w, (l) => {
        l.moveTo(x, y + off);
        l.quadraticCurveTo(x + sign * len * 0.58, y - 10 + off, a + sign * 0.72, b + off);
      });
    }
  }
  leaf(center(99) + 19, 89, 1, 72, 0.03, 23, 10, 0.94);
  leaf(center(69) - 22, 66, -1, 64, 0.48, 22, 13, 1);
  // A foreshortened leaf behind the head.
  leaf(center(60) + 1, 60, 1, 51, -0.69, 10, 2, 0.68);
  // A few blades from the same dark bank interrupt the lower silhouette.
  for (let n = 0; n < 88; n++) {
    const side = roll() < 0.5 ? -1 : 1;
    const x = (roll() - 0.5) * 190,
      foot = 169 + roll() * 36;
    const h = (26 + roll() ** 3 * 73) * (0.96 - abs(x) / 420),
      bend = (7 + roll() * 38) * side;
    const tip = x + bend,
      top = foot - h;
    const tone = dusk ? "#79a292" : "#a5ae6c";
    p.save();
    p.globalAlpha = (0.32 + 0.57 * roll()) * (1 - abs(x) / 110);
    p.fillStyle = washStops(p.createLinearGradient(x, foot, tip, top), [
      [0, "#041b17"],
      [0.66, "#0d2c21"],
      [1, n % 4 === 0 ? tone : "#264535"],
    ]);
    p.beginPath();
    p.moveTo(x, foot);
    p.quadraticCurveTo(x + bend * 0.13, foot - h * 0.73, tip, top);
    p.quadraticCurveTo(
      x + bend * 0.18 + side * 2,
      foot - h * 0.63,
      x + side * (2 + roll() * 4),
      foot,
    );
    p.closePath();
    p.fill();
    p.restore();
  }
  stipple(p, 3131, 280, 320, 3);
  return p.canvas;
}

// Thirty-four ray florets. The front layer overlaps the shaded back layer.
// Individual tapered rays turn and fold in the light.
function flowerPlate(dusk) {
  const p = tile(128, 128, 5),
    roll = random(8691);
  p.translate(64, 64);
  p.lineJoin = "round";
  function ray(a, inner, back) {
    const length = inner ? 19 + roll() * 9 : 24 + roll() * 10;
    const half = (inner ? 4.5 : 5.4) + roll() * 2.25;
    const bend = roll() * 8 - 4;
    const left = roll() > 0.5 ? -1 : 1;
    const light = 0.5 + 0.5 * cos(a + 2.3);
    p.save();
    p.rotate(a);
    p.translate(18, 0);
    p.scale(1, left);
    const shape = new Path2D();
    shape.moveTo(-3, 0);
    shape.bezierCurveTo(
      2,
      -half * 0.74,
      length * 0.38,
      -half * 1.1,
      length * 0.67,
      bend * 0.48 - half * 0.7,
    );
    shape.quadraticCurveTo(length * 0.89, bend - half * 0.47, length, bend);
    shape.bezierCurveTo(
      length * 0.8,
      bend + 0.6,
      length * 0.67,
      bend * 0.56 + half * 1.44,
      length * 0.32,
      half * 0.81,
    );
    shape.quadraticCurveTo(2, half * 0.67, -3, 0);
    const sun = light * 0.77 + roll() * 0.23;
    const tones = back
      ? ["#614c20", "#997b2b", "#889548"]
      : dusk
        ? ["#96501e", inner ? "#a27336" : "#796137", sun > 0.64 ? "#ebc578" : "#a6ab81"]
        : [
            "#a95310",
            inner ? "#e99d22" : sun < 0.43 ? "#d78919" : "#e59923",
            sun < 0.25 ? "#e4a433" : sun < 0.6 ? "#ffcd56" : "#ffe68d",
          ];
    p.fillStyle = washStops(p.createLinearGradient(1, 0, length, 0), [
      [0, tones[0]],
      [0.38, tones[1]],
      [1, tones[2]],
    ]);
    p.fill(shape);
    p.save();
    p.clip(shape);
    p.fillStyle = back ? "#061f2445" : dusk ? "#07202e4f" : "#98370d35";
    p.beginPath();
    p.moveTo(0, 0);
    p.quadraticCurveTo(length * 0.63, half * (roll() - 0.65), length, bend);
    p.lineTo(length, 14);
    p.lineTo(0, 14);
    p.fill();
    for (let j = -6; j < 7; j++) {
      const f = j / 7;
      inkLine(
        p,
        (j % 3 ? "#ffedab" : "#5d2a09") + (dusk ? "34" : "59"),
        0.1 + 0.31 * roll(),
        (l) => {
          l.moveTo(0, f * 1.48);
          l.bezierCurveTo(
            length * 0.3,
            f * half,
            length * 0.72,
            bend * 0.4 + f * half,
            length - 1.7,
            bend + f * 0.93,
          );
        },
      );
    }
    p.restore();
    p.strokeStyle = back ? "#42321366" : dusk ? "#ffe09c77" : "#fff0a68a";
    p.lineWidth = 0.36;
    p.stroke(shape);
    p.restore();
  }
  for (let i = 0; i < 13; i++) ray(i * phi, true, true);
  for (let i = 0; i < 21; i++) ray(-1.64 + (TAU * (i + roll() * 0.37)) / 21, false, false);
  for (let i = 0; i < 13; i++) ray(-1.47 + (TAU * (i + roll() * 0.52)) / 13, true, false);
  // An irregular ochre fringe of pollen around a dark convex seed disc.
  const disc = p.createRadialGradient(-6, -8, 3, 0, 0, 24.6);
  p.fillStyle = washStops(disc, [
    [0, dusk ? "#723f1e" : "#73401b"],
    [0.59, "#482b17"],
    [0.82, "#301f13"],
    [0.91, "#6b3711"],
    [1, "#b86a14a0"],
  ]);
  dot(p, 0, 0, 24.6);
  for (let i = 0; i < 490; i++) {
    const a = i * phi,
      r = 20.6 + roll() * 3.84;
    p.fillStyle = ["#713210", "#4c2d12", "#b97c23", "#ffbb39", "#ffdf84"][floor(roll() * 4.3)];
    dot(p, cos(a) * r, sin(a) * r, 0.32 + 0.52 * roll());
  }
  // Each successive seed turns through the golden angle. Its radius grows
  // with the square root of its index, keeping the area per seed constant.
  for (let i = 143; i >= 0; i--) {
    const a = i * phi,
      r = 20.9 * Math.sqrt((i + 0.45) / 144);
    p.save();
    p.translate(cos(a) * r, sin(a) * r);
    p.rotate(a + 0.64);
    const l = 1.58 + 0.18 * roll(),
      w = 1.06 + 0.19 * roll();
    p.fillStyle = "#201e10";
    p.beginPath();
    p.ellipse(0, 0.21, l, w, 0, 0, TAU);
    p.fill();
    p.fillStyle = dusk
      ? "#c58836"
      : ["#bd7526", "#cb8530", "#db9435", "#d99739"][floor(roll() * 4)];
    p.beginPath();
    p.ellipse(-0.1, -0.18, l * 0.85, w * 0.85, 0, 0, TAU);
    p.fill();
    p.fillStyle = dusk ? "#ffe697" : "#ffe493";
    p.beginPath();
    p.ellipse(-0.42, -0.52, 0.84, 0.35, 0, 0, TAU);
    p.fill();
    p.restore();
  }
  stipple(p, 88441, 128, 128, 5);
  return p.canvas;
}

const stems = [plantPlate(false), plantPlate(true)],
  blooms = [flowerPlate(false), flowerPlate(true)];
function seedhead(gate, { sceneTime, air, reduced, hover, plantBase, starlight }) {
  const p = gate.getContext("2d"),
    dark = step(22, 30, sceneTime);
  const airPhase = (TAU * air) / 7.5,
    breath = reduced ? 0.5 : 0.5 - 0.5 * cos(airPhase);
  const open = breath * 0.05 + hover * 0.118;
  const x = 0,
    y = -open * 19;
  p.setTransform(gate.width / 280, 0, 0, gate.height / 400, 0, 0);
  p.clearRect(0, 0, 280, 400);
  p.save();
  p.translate(140, 70);
  p.imageSmoothingQuality = "high";
  function layers(images, x, y, w, h) {
    if (dark < 1) p.drawImage(images[0], x, y, w, h);
    if (dark > 0) {
      p.globalAlpha = dark;
      p.drawImage(images[1], x, y, w, h);
      p.globalAlpha = 1;
    }
  }
  layers(stems, -140, -10, 280, 320);
  p.globalCompositeOperation = "destination-in";
  const fade = p.createLinearGradient(0, 0, 0, plantBase);
  p.fillStyle = washStops(fade, [
    [0, "#000"],
    [0.32, "#000"],
    [0.59, "#000b"],
    [0.83, "#0003"],
    [1, "#0000"],
  ]);
  p.fillRect(-140, -70, 280, 400);
  p.globalCompositeOperation = "source-over";
  p.translate(x, y);
  p.rotate(-0.14 + 0.022 * breath + 0.075 * hover);
  p.scale(0.918 + open, 0.98 + open);
  layers(blooms, -64, -64, 128, 128);
  // Soft glints follow the same two interlacing families of spirals.
  p.fillStyle = "#fff1a6";
  for (let i = 0; i < 144; i++) {
    const a = i * phi,
      r = 20.9 * Math.sqrt((i + 0.45) / 144);
    const sheen = 0.5 + 0.5 * cos(a * 13 - r * 0.57 - airPhase);
    p.globalAlpha = (0.28 + 0.34 * dark + 0.33 * hover) * (0.17 + 0.83 * sheen);
    dot(p, cos(a) * r, sin(a) * r, 0.52 + 0.47 * sheen);
  }
  p.globalAlpha = 0.25 + 0.57 * dark + 0.15 * hover;
  const radius = 34 + 18 * breath + 7 * hover;
  p.drawImage(starlight, -radius, -radius, 2 * radius, 2 * radius);
  p.restore();
}

// One butterfly, drawn at the scale of the nearest leaves. It shares the
// button hit area, even in flight. Fold the near and far wings separately.
const visitor = $("#visitor"),
  insect = tile(220, 220),
  detail = visitor.getContext("2d");
visitor.onpointerdown = (e) => {
  if (e.isPrimary) visitor.setPointerCapture(e.pointerId);
};

function wingPlate() {
  const p = tile(56, 92, 4);
  p.translate(3, 44);
  function shape(color, form) {
    p.fillStyle = color;
    p.fill(new Path2D(form));
  }
  shape(
    "#172820",
    "M0 0Q15 -4 30 1 Q42 14 29 21 L27 25 L25 25 Q31 43 27 41 L21 27 Q17 30 13 27 Q8 26 8 23 Q0 20 0 0",
  );
  shape("#e3a345", "M1 2L26 -1 Q34 11 23 17 L18 19 L11 17 Q5 16 1 2");
  shape("#ffda82", "M1 2L28 1 L25 9 Q13 13 8 12Z");
  shape("#1d2824", "M0 1C6 -18 30 -37 47 -38 Q50 -34 40 -14 L39 -10 L36 -7 L34 -2 L29 0 Q13 4 0 1");
  shape("#f4bd58", "M2 -1 Q14 -26 43 -35 Q34 -21 31 -8 Q25 1 2 -1");
  shape("#ffe7a1", "M4 -4 Q19 -25 43 -35 L33 -21Z");
  shape("#27312b", "M9 -14 L16 -19 L13 -6Z M18 -23 L23 -26 L21 -15Z M27 -29 L30 -30 L30 -22Z");
  p.lineWidth = 0.85;
  p.strokeStyle = "#5a4028";
  p.stroke(
    new Path2D(
      "M2 0 Q24 -17 40 -31 M6 -4 L30 -7 M13 -10 L34 -15 M3 3 L26 6 M2 3 L22 17 M2 3 L12 18",
    ),
  );
  for (const [x, y] of [
    [44, -31],
    [42, -26],
    [40, -21],
    [38, -16],
    [36, -11],
    [33, -6],
    [29, -3],
    [11, 22],
    [17, 24],
    [23, 22],
    [28, 18],
  ]) {
    p.fillStyle = "#ffe191";
    dot(p, x, y, 1.35);
  }
  p.fillStyle = "#8fbaae";
  dot(p, 18, 21, 1.8);
  dot(p, 25, 17, 1.9);
  p.fillStyle = "#e88138";
  dot(p, 11, 19, 2);
  return p.canvas;
}
const wing = wingPlate();
function butterfly(t, { seedSize, hover, W, H, reduced, air }) {
  const d = insect;
  if (t >= 26) {
    visitor.hidden = true;
    return;
  }
  visitor.hidden = false;
  const r = seedSize * (0.353 + 0.048 * hover);
  const X = min(W * 0.17, 204),
    Y = min(H * 0.093, 89);
  // Three short flights. The morning gust lifts it away from the flower.
  const arrival = reduced ? 0 : 1 - step(0, 3.15, t);
  const gust = hill(7.35, 10.7, 11.2, 16.55, t);
  const depart = step(22.2, 26, t);
  const flying = clamp(arrival + gust + depart);
  let x = r * 0.64,
    y = -r * 0.77,
    angle = 0.61;
  if (arrival > 0) {
    x -= arrival * X * 1.53;
    y -= arrival * Y * (0.43 + 0.35 * sin(t * 4.5));
    angle += arrival * 0.94;
  } else if (gust > 0) {
    x += X * gust * (0.84 + 0.19 * cos(t * 2.65));
    y -= Y * gust * (0.86 + 0.48 * sin(t * 3.1));
    angle += gust * (1.32 - 3.66 * step(10.3, 11.9, t));
  } else if (depart > 0) {
    x -= (W * 0.54 + 60) * depart;
    y -= Y * depart * (1.48 + 0.46 * sin(t * 4.1));
    angle -= 2.1 * step(22.2, 23.1, t);
  }
  const lift = sin(t * 12.3) * flying;
  visitor.style.transform =
    "translate(-50%,-50%) translate(" + x.toFixed(2) + "px," + (y + lift * 3).toFixed(2) + "px)";
  d.clearRect(0, 0, 220, 220);
  d.save();
  d.translate(110, 110);
  d.scale(1.94, 1.94);
  d.rotate(angle + 0.08 * sin(air * 3.4) + lift * 0.17);
  const rest = mix(0.71 + 0.2 * cos((air * TAU) / 7.5) + 0.075 * sin(air * 3.8), 0.99, hover);
  const flap = step(0, 0.15, flying),
    beat = t * 33 + 2.7 * sin(t * 4.4);
  for (const side of [-1, 1]) {
    const open = mix(rest, 0.57 + 0.418 * cos(beat + 0.09 * side), flap);
    d.save();
    d.scale(side * max(0.12, open + side * 0.065 * (1 - hover)), 1);
    d.transform(1, (1 - open) * -0.2, 0, 1, 0, 0);
    d.drawImage(wing, -3, -44, 56, 92);
    d.restore();
  }
  d.strokeStyle = "#ffe5a1";
  d.lineWidth = 0.92;
  d.beginPath();
  d.moveTo(0, -10);
  d.quadraticCurveTo(-2, -22, -9, -26);
  d.moveTo(0, -10);
  d.quadraticCurveTo(2, -24, 8, -27);
  d.stroke();
  d.fillStyle = "#172720";
  d.beginPath();
  d.ellipse(0, 2, 2.6, 15, 0, 0, TAU);
  d.fill();
  dot(d, 0, -12, 2.6);
  d.fillStyle = "#fdcf73";
  d.fillRect(-1.4, -8, 0.82, 19);
  d.restore();
  const side = visitor.width;
  detail.clearRect(0, 0, side, side);
  detail.globalAlpha = 0.9;
  detail.imageSmoothingQuality = "high";
  detail.drawImage(d.canvas, 0, 0, side, side);
}

export { visitor, seedhead, butterfly };
