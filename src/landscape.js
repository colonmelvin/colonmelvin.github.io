import {
  $,
  TAU,
  sin,
  cos,
  pow,
  abs,
  max,
  min,
  floor,
  round,
  mix,
  smooth,
  step,
  hill,
  random,
  hash,
  fb,
  dot,
  tile,
} from "./tools.js";

// Printmaking layers. The atmospheric plates repeat horizontally.
let haze, cloud, moonDust;
function wash() {
  const w = 800,
    h = 296,
    a = tile(w, h),
    b = tile(w, h);
  const field = new Float32Array(w * h);
  for (let o = 0; o < 7; o++) {
    const n = 4 << o,
      v = 3 << o,
      r = random(711 + o),
      grid = Float32Array.from({ length: n * (v + 1) }, () => r() - 0.5);
    for (let y = 0; y < h; y++) {
      const dy = (y / h) * v,
        j = floor(dy),
        f = smooth(dy - j);
      for (let x = 0; x < w; x++) {
        const u = (x / w) * n,
          i = floor(u),
          z = smooth(u - i),
          k = (i + 1) % n;
        field[x + y * w] +=
          pow(0.54, o) *
          mix(
            mix(grid[j * n + i], grid[j * n + k], z),
            mix(grid[(j + 1) * n + i], grid[(j + 1) * n + k], z),
            f,
          );
      }
    }
  }
  for (const d of [a, b]) {
    const im = d.createImageData(w, h),
      data = im.data;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = y * w + x,
          n = field[k],
          f = y / h;
        const q = smooth(0.3 + n * 2.15),
          dull = d === b;
        data[4 * k] = dull ? 44 : 255;
        data[4 * k + 1] = dull ? 68 : 251;
        data[4 * k + 2] = dull ? 73 : 224;
        data[4 * k + 3] = floor(255 * q * sin(f * Math.PI) ** 1.35);
      }
    d.putImageData(im, 0, 0);
  }
  haze = a.canvas;
  cloud = b.canvas;
  const d = tile(256, 256),
    r = random(19);
  for (let i = 0; i < 10500; i++) {
    const u = r() * 256,
      v = r() * 256;
    d.globalAlpha = r() * 0.065;
    d.fillStyle = r() > 0.6 ? "#fffee7" : "#6f5d42";
    dot(d, u, v, 0.2 + r() * 3);
  }
  moonDust = d.canvas;
}
function streak(g, W, H, img, move, top, height, len, alpha) {
  if (alpha < 0.003) return;
  g.globalAlpha = alpha;
  const width = round(W * len);
  for (let left = ((move % 1) - 1) * width; left < W; left += width)
    g.drawImage(img, left, top * H, width, H * height);
  g.globalAlpha = 1;
}
function atmosphere(g, t, { H, W, C, cloudShift, px, night, storm, small, air }) {
  const fill = g.createLinearGradient(0, 0, 0, H * 0.675);
  fill.addColorStop(0, C[0]);
  fill.addColorStop(0.56, C[1]);
  fill.addColorStop(1, C[2]);
  g.fillStyle = fill;
  g.fillRect(0, 0, W, H);
  const d = cloudShift + px * 0.004;
  streak(g, W, H, haze, d + 0.2, -0.16, 0.48, 1.42, 0.71 * (1 - night));
  streak(
    g,
    W,
    H,
    cloud,
    d * 1.16 + 0.9,
    -0.16,
    0.65,
    1.6,
    (0.115 + 0.43 * storm) * (1 - night * 0.77),
  );
  streak(g, W, H, haze, d * 0.91 + 0.5, 0.15, 0.32, 1.28, 0.37 * (1 - night));
  streak(
    g,
    W,
    H,
    cloud,
    d * 1.87 + 0.14,
    0.22,
    0.22,
    1.15,
    (0.06 + 0.24 * storm) * (1 - night * 0.6),
  );
  if (t < 27) {
    g.globalAlpha = 0.34 * (1 - night);
    const wash = g.createLinearGradient(0, H * 0.3, W, H * 0.43);
    wash.addColorStop(0, "#ffc56700");
    wash.addColorStop(0.2 + (0.54 * t) / 27, "#ffdd88");
    wash.addColorStop(1, "#ffe2af00");
    g.fillStyle = wash;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
  }
  if (t > 22) {
    const up = step(22.2, 31, t);
    for (let i = 0; i < (small ? 80 : 181); i++) {
      const x = (hash(i + 71) + 0.01 * px) * W,
        y = hash(i + 740) * 0.58 * H;
      const a = step(23 + hash(i + 251) * 5, 29.6, t) * (0.51 + 0.21 * sin(i * 5 + air * 1.1));
      g.globalAlpha = a;
      g.fillStyle = "#fff4d2";
      dot(g, x, y, 0.38 + hash(i * 6) ** 6 * 0.97);
      if (i % 31 === 0) {
        g.fillRect(x - 0.5, y - 3, 1, 6);
        g.fillRect(x - 2, y - 0.5, 4, 1);
      }
    }
    const cx = W * (0.753 - 0.088 * up + 0.01 * px),
      cy = H * (0.688 - 0.46 * up),
      r = min(W * 0.064, H * 0.042);
    g.globalAlpha = up;
    const halo = g.createRadialGradient(cx, cy, 0, cx, cy, r * 7);
    halo.addColorStop(0, "#ffecad47");
    halo.addColorStop(0.27, "#f8e8ae18");
    halo.addColorStop(1, "#ffe89f00");
    g.fillStyle = halo;
    g.fillRect(cx - r * 7, cy - r * 7, r * 14, r * 14);
    g.fillStyle = "#ffefd0";
    dot(g, cx, cy, r);
    g.save();
    g.clip();
    g.drawImage(moonDust, cx - r, cy - r, r * 2, r * 2);
    g.restore();
    g.globalAlpha = 1;
  }
}
function ground(k, u) {
  const hill = cos(TAU * (u + 0.02));
  const rough = fb(4.7 * u + 33 * k + 102) * 0.096 + fb(22 * u + 15 * k) * 0.027;
  if (k === 0) return 0.539 + 0.033 * sin(u * 11 - 3) + rough - 0.055 * hill;
  if (k === 1) return 0.578 + 0.043 * sin(u * 8 + 3) + rough * 0.82 - 0.065 * hill;
  if (k === 2) return 0.609 + 0.035 * sin(u * 11 - 1.45) + rough * 0.68 - 0.048 * hill;
  if (k === 3) return 0.665 + 0.032 * sin(u * 7 - 2) + rough * 0.62 - 0.04 * hill;
  if (k === 4) return 0.765 + 0.023 * sin(u * 10 + 2) + rough * 0.39 - 0.065 * hill;
  return 0.833 + 0.022 * sin(u * 9) + rough * 0.36 - 0.079 * hill;
}
function landPlate(k, { W, H, D, small }) {
  const w = W,
    h = H * 0.8,
    res = min(D, k < 2 ? 1.05 : k < 4 ? 1.33 : 1.65);
  const b = tile(w, h, res),
    rand = random(4809 + 117 * k),
    low = (u) => h - H * (1 - ground(k, u));
  b.lineJoin = "round";
  b.lineCap = "round";
  // Closed silhouettes with a finely serrated line at the crest.
  b.beginPath();
  b.moveTo(0, h);
  for (let i = 0; i <= w; i++) b.lineTo(i, low(i / w) - rand() * (k < 2 ? 1.8 : 3));
  b.lineTo(w, h);
  b.fill();
  if (k < 2) return { img: b.canvas, k, h };
  function pine(x, y, s, lean) {
    const trunk = s * (0.009 + rand() * 0.01);
    b.beginPath();
    b.moveTo(x - trunk, y);
    b.lineTo(x + lean, y - s);
    b.lineTo(x + trunk, y);
    b.fill();
    if (s < 11) {
      b.beginPath();
      b.moveTo(x - s * 0.19, y - 1);
      b.lineTo(x + lean, y - s);
      b.lineTo(x + s * 0.16, y - 2);
      b.fill();
      return;
    }
    const count = round(13 + min(46, s * 0.148)),
      side = 0.1 + rand() * 0.139;
    const L = x + lean;
    b.beginPath();
    for (let j = 0; j < count; j++) {
      const f = ((j + 1) / count) * 0.91,
        z = j % 2 ? 1 : -1;
      const dx = (0.25 + rand()) * side * s * pow(f, 0.82) * z,
        dy = (0.05 + rand() * 0.9) * abs(dx);
      const a = L - lean * f,
        m = y - s + f * s;
      b.moveTo(a, m);
      b.quadraticCurveTo(a + dx * 0.65, m + dy, a + dx, m + dy * 0.79);
      b.lineTo(a + dx * 0.48, m + dy * 0.84 + min(4, 0.033 * s));
      b.lineTo(a, m + 0.039 * s);
    }
    b.fill();
    if (s < 25) return;
    b.beginPath();
    function spray(a, m, v, l, depth) {
      const dx = cos(v) * l,
        dy = sin(v) * l;
      b.moveTo(a, m);
      b.lineTo(a + dx, m + dy);
      if (depth <= 0) return;
      const dir = dx > 0 ? 1 : -1;
      spray(a + dx, m + dy, v - dir * (0.22 + rand() * 0.49), l * 0.62, depth - 1);
      spray(a + dx * 0.63, m + dy * 0.63, v + dir * (0.23 + rand() * 0.7), l * 0.58, depth - 1);
    }
    for (let j = 0; j < count; j++) {
      const f = ((j + 1) / count) * 0.9,
        z = j % 2 ? 1 : -1;
      const l = side * s * pow(f, 0.79) * (0.3 + rand() * 0.64);
      spray(
        L - lean * f,
        y - s + f * s,
        z > 0 ? 0.18 + rand() : Math.PI - 0.18 - rand(),
        l,
        s > 110 ? 4 : s > 43 ? 3 : 2,
      );
    }
    b.lineWidth = max(0.66, s * 0.007);
    b.stroke();
  }
  const gap = [0, 0, 1.6, 3, 5, 9][k] * (small ? 0.8 : 1);
  for (let i = -5; i < w + 10; i += gap * (0.6 + rand() * 0.78)) {
    const u = i / w,
      edge = pow(abs(2 * u - 1), 1.8);
    const h0 = [0, 0, 0.012, 0.033, 0.074, 0.14][k];
    const size =
      min(H, small ? W * 1.47 : W * 0.87) * h0 * (0.35 + 1.22 * edge) * (0.35 + rand() ** 1.8);
    pine(i, low(u) + size * 0.045 + 1, size, (rand() - 0.5) * size * 0.14);
  }
  // Individually composed framing trees and near-bank brush.
  if (k === 5) {
    for (const [u, z, lean] of [
      [0.021, 0.34, 0.025],
      [0.058, 0.245, -0.035],
      [0.135, 0.174, 0.043],
      [0.942, 0.172, -0.035],
      [0.985, 0.254, -0.045],
    ]) {
      const height = min(H, 1.25 * W) * z;
      pine(w * u, low(u) + 2, height, lean * height);
    }
  }
  return { img: b.canvas, k, h };
}
function assemble({ trees, W, H, small }) {
  const frames = $("#woods");
  frames.replaceChildren();
  for (let k = 0; k < 6; k++) {
    const layer = trees[k],
      { img, h } = layer,
      mask = img.getContext("2d");
    const tint = k < 3 ? "#304e47" : k === 3 ? "#315145" : k === 4 ? "#194439" : "#0a3026";
    mask.globalCompositeOperation = "source-in";
    mask.fillStyle = tint;
    mask.fillRect(0, 0, W + 1, h + 1);
    mask.globalCompositeOperation = "source-over";
    if (k < 4) {
      const f = mask.createLinearGradient(0, H * 0.29, 0, H * 0.525);
      f.addColorStop(0, "#ffeec200");
      f.addColorStop(0.62, "#ffebba45");
      f.addColorStop(1, "#ffebba00");
      mask.fillStyle = f;
      mask.fillRect(0, 0, W, H * 0.55);
    }
    const shift = small ? 0.067 : 0.097;
    img.style.cssText =
      "width:" +
      (100 + shift * 200) +
      "%;height:80%;left:" +
      -shift * 100 +
      "%;opacity:" +
      [0.115, 0.2, 0.31, 0.54, 0.78, 1][k] +
      ";transform-origin:50% " +
      (55 + 3.5 * k) +
      "%";
    frames.append(img);
    if (k === 2 || k === 3) {
      const fog = tile(1600, 180);
      fog.drawImage(haze, 0, 0, 800, 180);
      fog.drawImage(haze, 800, 0, 800, 180);
      layer.mist = fog.canvas;
      layer.mist.style.cssText = "width:204%;height:14.4%;top:" + (49 + k * 2.7) + "%;left:0";
      frames.append(layer.mist);
    }
  }
  const amber = document.createElement("div");
  amber.id = "amber";
  frames.append(amber);
}
function landscape(t, { trees, storm, air, pan, small, px, W, py, H, cloudShift, night }) {
  for (let k = 0; k < 6; k++) {
    const { img, mist } = trees[k];
    const sway =
      (0.001 + storm * (0.001 + k * k * 0.003)) *
      (0.86 + 0.21 * sin(air * 3.5 - k) + 0.15 * sin(air * 6 + k));
    const dx = (pan * (small ? 0.023 : 0.048) + px * 0.022) * W * (0.07 + (k * k) / 25);
    img.style.transform =
      "translate3d(" + dx + "px," + py * k * H * 0.002 + "px,0) skewX(" + -sway + "rad)";
    if (mist) {
      mist.style.transform =
        "translate3d(" + (-1 + ((cloudShift * 0.64 + 0.57 * k) % 1)) * 50 + "%,0,0)";
      mist.style.opacity = (0.65 - 0.13 * storm) * (1 - 0.8 * night);
    }
  }
  $("#amber").style.opacity = 0.31 * hill(18, 22, 23, 28, t);
}

export { wash, atmosphere, landPlate, assemble, landscape };
