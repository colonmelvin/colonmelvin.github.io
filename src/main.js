import {
  $,
  TAU,
  exp,
  abs,
  max,
  min,
  round,
  mix,
  step,
  hill,
  random,
  hash,
  dot,
  tile,
  size,
} from "./tools.js";
import { tape } from "./market.js";
import { wash, atmosphere, landPlate, assemble, landscape } from "./landscape.js";
import { birds, flock, leaves, lights } from "./wildlife.js";
import { visitor, seedhead, butterfly } from "./sunflower.js";
import { initAudio } from "./audio.js";
import { initPractices } from "./practices.js";
const field = $("#land"),
  front = field.getContext("2d"),
  skyLayer = $("#sky").getContext("2d", { alpha: false }),
  chart = $("#prices").getContext("2d"),
  main = $("main"),
  forest = $("dialog"),
  portal = $("#enter"),
  slider = $("#rail input");
let W,
  H,
  D,
  small,
  flat,
  trees = [],
  sceneTime = 0,
  air = 0,
  dt = 0,
  last = 0,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
const reduced = paused,
  END = 32,
  scenes = [0, 7.3, 10.25, 15.5, 22, 27],
  names = ["Balance", "Breakout", "Retest", "New value", "The close", "After hours"];
let pan = 0,
  panAim = 0,
  px = 0,
  py = 0,
  tx = 0,
  ty = 0,
  grab = null,
  hover = 0,
  entering = 0,
  active = -1,
  scrubbing = false,
  night = 0,
  storm = 0,
  cloudShift = 0;
function paper() {
  const b = tile(260, 260),
    img = b.createImageData(260, 260),
    buf = img.data,
    r = random(31);
  for (let i = 0; i < buf.length; i += 4) {
    let n = (r() + r()) * 110;
    buf[i] = n;
    buf[i + 1] = n;
    buf[i + 2] = n * 0.9;
    buf[i + 3] = 255;
  }
  b.putImageData(img, 0, 0);
  for (let i = 0; i < 360; i++) {
    b.fillStyle = r() > 0.5 ? "#fffc" : "#372a0a66";
    b.fillRect(r() * 260, r() * 260, r() * 3 + 0.3, 0.55);
  }
  $("#paper").style.backgroundImage = "url(" + b.canvas.toDataURL() + ")";
}
function palette(hex) {
  return hex.split(" ").map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)));
}
const light = [
  [0, "eae4cf f8efd9 fdd991 224638 134335 0b3029 061f1c eff7dc ad582b"],
  [5, "d4e1d8 f4eedb ffdfa8 153e36 1c5240 103a2c 08251e fcffec b85522"],
  [8.7, "91aca9 c8d2c5 f8d491 0e302e 284d3d 13362b 06201c dfeadf 933707"],
  [14, "d5e1d6 f3ecd6 ffdea1 133d33 245743 113e32 072920 fdf8e5 b34d1b"],
  [20, "e0cfb4 f7dbaf fbb970 432d23 345446 20382c 101f1c f8f1cf a43821"],
  [23, "c78b77 f2af78 f9c263 361e27 493d37 272b29 101e1c ffdfb9 952c18"],
  [26, "4d5367 a68380 f3a768 fff3d5 314248 152e30 081d1e fee1b8 ffa559"],
  [30.5, "071e2b 173947 597777 e4f2df 1c4042 0c292b 05191b b8d3ce ffae5b"],
].map(([t, s]) => [t, palette(s)]);
let C, topInk;
function colors(t) {
  let n = 1;
  while (n < light.length - 1 && t > light[n][0]) n++;
  const [p, a] = light[n - 1],
    [q, b] = light[n],
    f = step(p, q, t);
  C = a.map((c, i) => "rgb(" + c.map((x, j) => round(mix(x, b[i][j], f))).join(",") + ")");
  topInk = t >= 24.91 ? "#fff4de" : "#17352e";
  main.style.setProperty("--ink", topInk);
  main.classList.toggle("dark", t > 24.91);
}

let starlight, plantBase, seedSize, portalY;
// One clock drives the candles, terrain and wildlife. The clearing pauses it.
function scene() {
  return {
    W,
    H,
    D,
    small,
    flat,
    px,
    py,
    pan,
    cloudShift,
    trees,
    night,
    storm,
    sceneTime,
    air,
    hover,
    reduced,
    C,
    starlight,
    seedSize,
    plantBase,
    portalY,
  };
}
const { chime, updateSound, soundStep } = initAudio(() => ({
  paused,
  storm,
  night,
  sceneTime,
  inside: clearing.inside,
  waiting: clearing.waiting,
}));
const clearing = initPractices({
  forest,
  portal,
  request,
  metrics: scene,
  resetClock() {
    last = 0;
  },
  afterReturn() {
    entering = 0;
    last = 0;
  },
  reduced,
  chime,
  updateSound,
});
const score = $("#score"),
  gate = $("#gateway");
let railW = 0,
  railH = 0,
  raf = 0;
function resize() {
  const w = main.clientWidth,
    h = main.clientHeight;
  if (!w || !h) return;
  W = w;
  H = h;
  D = min(2, devicePixelRatio || 1, Math.sqrt(4200000 / (W * H)));
  small = w < 740;
  flat = h < 580;
  size(field, W, H, min(D, 1.35));
  size($("#prices"), W, H, D);
  size($("#sky"), W, H, min(D, 0.78, Math.sqrt(530000 / (W * H))));
  railW = score.clientWidth;
  railH = score.clientHeight;
  size(score, railW, railH, D);
  size($("#bloom"), W, H, D);
  const r = portal.getBoundingClientRect();
  portalY = r.top + r.height * 0.5;
  seedSize = r.width;
  visitor.width = visitor.height = round(seedSize * 0.46 * min(devicePixelRatio || 1, 3));
  const detailRatio = min(3, devicePixelRatio || 1);
  gate.width = round(2.8 * seedSize * detailRatio);
  gate.height = round(4 * seedSize * detailRatio);
  plantBase = (100 * ($(".play").getBoundingClientRect().top + 13 - portalY)) / seedSize;
  trees = Array.from({ length: 6 }, (_, i) => landPlate(i, scene()));
  assemble(scene());
  birds(scene());
  // Fill every canvas before the first frame, including on paused and rotated displays.
  paint(sceneTime);
  request();
}
const arrow = '<svg viewBox="0 0 22 22" aria-hidden="true">';
const icons = [
  arrow + '<path class="solid" d="M4 3h5v16H4zm9 0h5v16h-5z"/></svg>',
  arrow + '<path class="solid" d="M5 2L20 11 5 20Z"/></svg>',
  arrow + '<path d="M4.3 7.1a8 8 0 1 1-.6 6M4.3 2v5.1h5"/></svg>',
];
let playingIcon = -1;
function controls(t) {
  let chapter = 0;
  while (chapter < scenes.length - 1 && t >= scenes[chapter + 1]) chapter++;
  if (active !== chapter) {
    active = chapter;
    $(".phase small").textContent = "0" + (active + 1);
    $(".phase span").textContent = names[active];
    $(".phase").ariaLabel =
      names[active] + ". " + (active === 5 ? "Restart the day" : "Go to " + names[active + 1]);
  }
  let icon = t >= END ? 2 : paused ? 1 : 0;
  if (playingIcon !== icon) {
    $(".play").innerHTML = icons[icon];
    $(".play").ariaLabel = ["Pause", "Play", "Replay"][icon];
    $(".play").title = $(".play").ariaLabel;
    playingIcon = icon;
  }
  if (!slider.matches(":active")) slider.value = String(round((1000 * t) / END));
  slider.setAttribute("aria-valuetext", names[active] + ", " + round(t) + " seconds");
  const pen = score.getContext("2d"),
    y = railH * 0.5,
    x = 6 + ((railW - 12) * t) / END;
  pen.clearRect(0, 0, railW, railH);
  pen.fillStyle = "#eff5dc50";
  pen.fillRect(6, y - 0.5, railW - 12, 1);
  pen.fillStyle = "#ffda86";
  pen.fillRect(6, y - 0.5, x - 6, 1);
  for (let i = 0; i < railW - 12; i += small ? 5 : 6) {
    const u = (i / (railW - 12)) * END;
    const energy = force(u);
    let l = (1 - step(18, 29, u)) * (1.5 + hash(i + 4) * 3 + energy * (6 + 6 * hash(i + 70)));
    pen.fillStyle = i + 6 < x ? "#ffde9696" : "#e5f0df50";
    pen.fillRect(i + 6, y - l, 1, l * 2);
  }
  for (const s of scenes) {
    pen.fillStyle = "#fff9dcbc";
    pen.fillRect(round(6 + ((railW - 12) * s) / END), y - 6, 1, 12);
  }
  pen.fillStyle = "#ffdc89";
  dot(pen, x, y, 3.3);
  pen.strokeStyle = "#ffdc8966";
  pen.beginPath();
  pen.arc(x, y, 5.5, 0, TAU);
  pen.stroke();
}
function force(t) {
  return (
    0.26 * hill(1.4, 2.34, 2.55, 3.9, t) +
    0.9 * hill(6.7, 7.99, 8.52, 11.46, t) +
    0.57 * hill(11.94, 13.52, 14.08, 17.54, t)
  );
}
function paint(t) {
  night = step(22, 30, t);
  storm = force(t);
  cloudShift = 0.004 * t + 0.18 * step(6.7, 11.5, t) + 0.093 * step(11.9, 17.54, t) + air * 0.0017;
  colors(t);
  const frameState = scene();
  atmosphere(skyLayer, t, frameState);
  chart.clearRect(0, 0, W, H);
  tape(chart, t, frameState);
  landscape(t, frameState);
  front.clearRect(0, 0, W, H);
  flock(front, t, frameState);
  leaves(front, t, frameState);
  lights(front, t, frameState);
  seedhead(gate, frameState);
  butterfly(t, frameState);
  controls(t);
}
function request() {
  if (!raf) raf = requestAnimationFrame(frame);
}
function frame(now) {
  raf = 0;
  dt = last ? min(0.5, (now - last) / 1000) : 0;
  last = now;
  if (document.hidden) return;
  if (!paused && !forest.open && sceneTime >= END && dt > 0 && dt < 0.033) {
    last = now - dt * 1000;
    request();
    return;
  }
  if (forest.open) {
    clearing.practiceFrame(now);
    soundStep();
    if (!reduced || clearing.active) request();
    return;
  }
  if (!paused && !scrubbing) {
    air += dt;
    sceneTime = min(END, sceneTime + dt);
  }
  const ease = (from, to) =>
    reduced || abs(from - to) < 0.0002 ? to : mix(from, to, 1 - exp(-dt * 6));
  px = ease(px, tx);
  py = ease(py, ty);
  pan = ease(pan, panAim);
  hover = ease(hover, entering);
  paint(sceneTime);
  soundStep();
  if ((!paused && !scrubbing) || px !== tx || py !== ty || hover !== entering || pan !== panAim)
    request();
}
function start() {
  paper();
  wash();
  const s = tile(96, 96),
    f = s.createRadialGradient(48, 48, 0, 48, 48, 48);
  f.addColorStop(0, "#fffbe3");
  f.addColorStop(0.09, "#ffde8d");
  f.addColorStop(0.16, "#ffad4d6a");
  f.addColorStop(0.38, "#ffb84026");
  f.addColorStop(1, "#ffb84000");
  s.fillStyle = f;
  s.fillRect(0, 0, 96, 96);
  starlight = s.canvas;
  resize();
}
let resizeTimer;
window.onresize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resize, 100);
};
function restart() {
  sceneTime = 0;
  paused = false;
  air = 0;
  last = 0;
  request();
}
function toggle() {
  if (sceneTime >= END) restart();
  else {
    paused = !paused;
    last = 0;
    request();
  }
}
$(".mark").onclick = restart;
$(".play").onclick = toggle;
$(".phase").onclick = () => {
  if (active === scenes.length - 1) return restart();
  sceneTime = scenes[active + 1];
  request();
};
slider.onpointerdown = () => {
  scrubbing = true;
};
function release() {
  if (scrubbing) {
    scrubbing = false;
    last = 0;
    request();
  }
}
addEventListener("pointerup", release);
addEventListener("pointercancel", release);
slider.oninput = () => {
  sceneTime = (+slider.value * END) / 1000;
  request();
};
function seek(t) {
  sceneTime = max(0, min(END, t));
  request();
}
field.onpointerdown = (e) => {
  if (!e.isPrimary) return;
  grab = { x: e.clientX, y: e.clientY, pan: panAim, time: sceneTime, axis: null };
  field.setPointerCapture(e.pointerId);
};
field.onpointermove = (e) => {
  if (!reduced) {
    tx = e.clientX / W - 0.5;
    ty = e.clientY / H - 0.5;
  }
  if (grab && e.isPrimary) {
    let dx = e.clientX - grab.x,
      dy = e.clientY - grab.y;
    if (!grab.axis && abs(dx) + abs(dy) > 6) grab.axis = abs(dx) > abs(dy) ? "pan" : "day";
    if (grab.axis === "pan") panAim = max(-1, min(1, grab.pan + (dx / W) * 2));
    if (grab.axis === "day") {
      scrubbing = true;
      seek(grab.time - (dy / H) * END);
    }
  }
  request();
};
field.onpointerleave = () => {
  tx = ty = 0;
  request();
};
field.onpointerup =
  field.onpointercancel =
  field.onlostpointercapture =
    () => {
      grab = null;
      release();
    };
let wheelTimer;
main.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey || forest.open) return;
    if (abs(e.deltaX) > abs(e.deltaY)) panAim = max(-1, min(1, panAim - e.deltaX * 0.002));
    else {
      scrubbing = true;
      seek(sceneTime + max(-2, min(2, e.deltaY * (e.deltaMode ? 0.3 : 0.015))));
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(release, 200);
    }
    request();
  },
  { passive: true },
);
window.onkeydown = (e) => {
  if (forest.open || e.target === slider || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === " " && !e.target.closest("button")) {
    e.preventDefault();
    toggle();
  }
  if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(e.key))
    seek(sceneTime + (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1));
  if (e.key === "Home") seek(0);
  if (e.key === "End") seek(END);
};
portal.onfocus = portal.onmouseenter = () => {
  entering = 1;
  request();
};
portal.onblur = portal.onmouseleave = () => {
  entering = 0;
  request();
};

start();
