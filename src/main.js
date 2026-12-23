import { GOLDEN, TAU, abs, clamp, exp, floor, max, min, mix, smooth, sqrt } from "./math.js";
import { bars } from "./session.js";
import { child, sample } from "./terrain.js";
import { createStage } from "./stage.js";
import { arrange, buffer } from "./seeds.js";
import { REST, clock, layout, lightInk, scene } from "./story.js";
import { drawInk } from "./ink.js";
import { initAudio } from "./audio.js";
import { initPlay, plan } from "./play.js";
import { initPractices } from "./practices.js";

const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement,
  still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = $("#stage"),
  overlay = $("#ink"),
  sceneBox = $("#scene"),
  pen = overlay.getContext("2d");
const sections = $$("main section"),
  dial = $("#angle");

let stage = null;
try {
  stage = createStage(canvas);
} catch (error) {
  console.error(error);
}
root.classList.toggle("live", Boolean(stage));

let L = layout(innerWidth, innerHeight),
  tops = [],
  goal = 0, // where the scroll is
  s = 0, // where the picture is
  time = 0,
  wind = 0,
  last = 0,
  raf = 0,
  side = 1,
  dir = 1,
  open = 0,
  dawn = still ? 1 : 0, // the sun comes up once, when the page does
  angle = GOLDEN,
  lastBar = -1,
  outlined = -1,
  guide = { breath: 0.6, cycle: 0 };
const pointer = { x: 0, y: 0, tx: 0, ty: 0, force: 0, reach: 90 };

const audio = initAudio(() => ({
  paused: false,
  storm: now?.storm || 0,
  night: now?.night || 0,
  sceneTime: time,
  inside: practices.inside,
  waiting: practices.waiting,
}));
let now = null;
const practices = initPractices({ reduced: still, chime: audio.chime, changed: () => (audio.updateSound(), request()) });

let route = null;
function measure() {
  tops = sections.map((el) => [el.offsetTop, el.offsetHeight]);
  const words = (el) => [...el.querySelectorAll("h1, h2, p:not([hidden])")].map((p) => p.textContent.trim()).join(" ").split(/\s+/).length;
  route = plan(sections.map((el, i) => ({ top: tops[i][0], high: tops[i][1], words: words(el) })), innerHeight);
}
function resize() {
  const W = sceneBox.clientWidth,
    H = sceneBox.clientHeight;
  // How far down the words reach, on the tallest section but the last.
  const reach = max(...$$(".words").slice(1, 9).map((el) => el.lastElementChild.offsetTop + el.lastElementChild.offsetHeight));
  L = layout(W, H, reach / innerHeight);
  const D = min(2, devicePixelRatio || 1, sqrt(5.4e6 / (W * H)));
  stage?.resize(W, H, D);
  overlay.width = Math.round(W * D);
  overlay.height = Math.round(H * D);
  pen.setTransform(D, 0, 0, D, 0, 0);
  pointer.reach = L.tall ? 64 : 104;
  measure();
  scrolled();
}
function scrolled() {
  const y = scrollY,
    vh = innerHeight;
  let k = 0;
  while (k < tops.length - 1 && y >= tops[k + 1][0]) k++;
  goal = k + clamp((y - tops[k][0]) / tops[k][1]);
  root.classList.toggle("midday", y > vh * 0.3 && y < route.end - 2);
  sections.forEach((el, i) => {
    // Words fade up as they arrive and away as they leave.
    const [top, high] = tops[i],
      wait = el.id === "bend" ? 2 : 1.35, // let the seeds land before these
      come = i ? smooth((y + vh - top) / vh / 0.4 - wait) : 1,
      go = i === sections.length - 1 ? 1 : 1 - smooth((y + vh - top - high) / vh / 0.3);
    el.firstElementChild.style.setProperty("--seen", min(come, go).toFixed(3));
  });
  if (still) {
    const hold = REST[floor(min(goal + 0.4, 10))];
    if (hold !== s && !sceneBox.classList.contains("cut")) {
      sceneBox.classList.add("cut");
      setTimeout(() => {
        s = REST[floor(min(goal + 0.4, 10))];
        sceneBox.classList.remove("cut");
        request();
      }, 180);
    }
  } else if (abs(goal - s) > 1.6 && !sceneBox.classList.contains("cut")) {
    // A jump, from a link or the scrollbar: cut to it.
    sceneBox.classList.add("cut");
    setTimeout(() => {
      s = goal;
      sceneBox.classList.remove("cut");
      request();
    }, 240);
  }
  request();
}

function paint(dt) {
  const turning = goal > 0.5 && goal < 1.9;
  const want = turning ? turn : GOLDEN;
  angle = still || abs(want - angle) < 1e-7 ? want : mix(angle, want, 1 - exp(-dt * 7));
  now = scene(s, L, { dir, angle, open, breath: guide.breath, dawn: 1 - (1 - dawn) ** 4 });
  const { sky, air, hills, sun } = now;
  wind += dt * (0.004 + 0.075 * now.storm);
  if (stage) {
    // The drawn mountain: rewrite its outline while rounds are being added.
    const rounds = s > 7.5 && s < 9 ? now.rounds : 6;
    if (rounds !== outlined) {
      const l = min(floor(rounds), child.length - 2),
        a = sample(child[l]),
        b = sample(child[l + 1]),
        f = smooth(rounds - l);
      for (let i = 0; i < a.length; i++) a[i] = mix(a[i], b[i], f);
      stage.outline(a);
      outlined = rounds;
    }
    const made = arrange(now, L, time, pointer, still);
    const jolt = still ? 0 : now.storm ** 3 * 2.4;
    stage.draw({
      sky: { ...sky, uTime: time, uWind: wind, uSun: [mix(sun.x, L.ring.x, open), mix(sun.y, L.ring.y, open), max(sun.r, 1)] },
      hills: { uLayer: hills.flatMap((h) => h.layer), uView: hills.flatMap((h) => h.view), uFar: air.far, uNear: air.near, uMist: air.mist, uHaze: now.haze, uWind: wind, uShade: now.shade },
      seeds: buffer,
      behind: made.behind,
      count: made.count,
      shift: [Math.sin(time * 37) * jolt, Math.cos(time * 43) * jolt],
    });
  }
  const light = stage && lightInk(s);
  const ink = light ? "#fff2cb" : stage && now.flat > 0.4 ? "#2a1006" : "#08282b";
  drawInk(pen, now, L, { ink, faint: "#fff2cb", cycle: guide.cycle, ring: open });
  if (root.style.getPropertyValue("--ink") !== ink) root.style.setProperty("--ink", ink);
  const t = clock(s);
  if ($("#clock").textContent !== t) $("#clock").textContent = t;
  const strokes = String(2 * 3 ** min(6, Math.round(now.rounds)));
  if ($("#strokes").textContent !== strokes) $("#strokes").textContent = strokes;

  const bar = floor(now.at);
  if (bar > lastBar && bar - lastBar < 4 && s > 1.7 && s < 5.2) audio.note(bars[min(bar, bars.length - 1)].close * dir, now.storm);
  lastBar = bar;
}

function request() {
  if (!raf) raf = requestAnimationFrame(frame);
}
function frame(t) {
  raf = 0;
  if (document.hidden) {
    last = 0;
    return;
  }
  const dt = last ? min(0.1, (t - last) / 1000) : 0.016;
  last = t;
  const toward = (a, b, rate) => (still || abs(a - b) < 0.0004 ? b : mix(a, b, 1 - exp(-dt * rate)));
  if (!still) {
    time += dt;
    dawn = goal > 0.6 ? 1 : min(1, dawn + dt / 2.6);
    s = toward(s, goal, 7.5);
  }
  dir = toward(dir, side, 5.5);
  open = toward(open, practices.inside ? 1 : 0, 3.2);
  pointer.x = mix(pointer.x, pointer.tx, 1 - exp(-dt * 14));
  pointer.y = mix(pointer.y, pointer.ty, 1 - exp(-dt * 14));
  pointer.force *= exp(-dt * 1.9);
  guide = practices.tick(dt);
  paint(dt);
  audio.soundStep();
  if (!still || practices.running) request();
  else last = 0;
}

// The turn. At the golden angle the head closes up; a tenth of a degree
// either way and it opens into arms.
let turn = GOLDEN;
dial.oninput = () => {
  const degrees = +dial.value,
    home = abs(degrees - 137.51) < 0.006;
  turn = home ? GOLDEN : (degrees / 360) * TAU;
  $("#turn").textContent = degrees.toFixed(2) + "°";
  $("#verdict").textContent = home ? "No gaps anywhere." : abs(degrees - 137.51) < 0.05 ? "Already coming apart at the rim." : "It falls into arms, with bare ground between.";
  request();
};
for (const r of $$("[name=side]"))
  r.onchange = () => {
    side = r.value === "sell" ? -1 : 1;
    root.dataset.run = r.value;
    for (const el of $$("[data-side]")) el.hidden = el.dataset.side !== r.value;
    request();
  };

addEventListener("scroll", scrolled, { passive: true });
addEventListener(
  "pointermove",
  (e) => {
    if (still || e.pointerType === "touch") return;
    const d = Math.hypot(e.clientX - pointer.tx, e.clientY - pointer.ty);
    if (pointer.force < 0.02) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    }
    pointer.tx = e.clientX;
    pointer.ty = e.clientY;
    pointer.force = min(1, pointer.force + d * 0.012);
    request();
  },
  { passive: true },
);
document.addEventListener("visibilitychange", () => {
  audio.updateSound();
  if (!document.hidden) request();
});
canvas.addEventListener("webglcontextlost", () => {
  stage = null;
  root.classList.remove("live");
  request();
});
let timer = 0;
addEventListener("resize", () => {
  clearTimeout(timer);
  timer = setTimeout(resize, 90);
});
document.fonts.ready.then(resize);

// The day plays itself, unless the reader has asked for less motion.
if (stage && !still) {
  root.classList.add("plays");
  $(".begin").textContent = "Play the day";
  const button = $(".play"),
    day = initPlay(
      () => route,
      (on) => (button.textContent = on ? "Pause" : "Play"),
    );
  button.onclick = day.toggle;
  for (const a of $$(".begin, .next"))
    a.onclick = (e) => {
      e.preventDefault();
      day.start();
    };
}

resize();
if (still) s = REST[floor(min(goal + 0.4, 10))];
else s = goal;
request();
