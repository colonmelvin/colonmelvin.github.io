import { abs, clamp, exp, floor, hill, min, mix, sqrt } from "./math.js";
import { bars } from "./session.js";
import { createStage } from "./stage.js";
import { arrange, buffer } from "./crowd.js";
import { LEAVES, LENGTH, NIGHT, PULLED, STILLS, STRIKES, film, layout } from "./film.js";
import { skyline } from "./terrain.js";
import { drawInk } from "./ink.js";
import { initAudio } from "./audio.js";
import { initPractices } from "./practices.js";

const $ = (s) => document.querySelector(s);
const root = document.documentElement,
  still = matchMedia("(prefers-reduced-motion: reduce)").matches,
  canvas = $("#stage"),
  overlay = $("#ink"),
  box = $("#scene"),
  pen = overlay.getContext("2d"),
  hold = $("#play");

let stage = null;
try {
  stage = createStage(canvas);
} catch (error) {
  console.error(error);
}
root.classList.toggle("live", Boolean(stage));

// `?t=60` opens the film at that second, and `?side=sell` with sellers in control.
const asked = new URLSearchParams(location.search);
let L = null,
  now = null,
  t = still ? STILLS[0] : clamp(+asked.get("t") || 0, 0, LENGTH - 0.01),
  dir = asked.get("side") === "sell" ? -1 : 1,
  playing = true,
  push = 0,
  time = 0,
  wind = 0,
  last = 0,
  raf = 0,
  open = 0,
  held = 0,
  pace = 0.016,
  late = 0,
  ease = 1,
  lastBar = -1,
  guide = { breath: 0.6, cycle: 0 };
const pointer = { x: 0, y: 0, tx: 0, ty: 0, force: 0, reach: 90 };

const audio = initAudio(() => ({
  paused: !playing,
  storm: now?.storm || 0,
  night: now?.night || 0,
  // The market holds its breath before it moves.
  hush: hill(35.8, 37.4, 40.2, 41.4, t),
  sceneTime: time,
  inside: practices.inside,
  waiting: practices.waiting,
}));
// The practices happen at night. The film waits where it was.
let away = false;
const practices = initPractices({
  reduced: still,
  chime: audio.chime,
  changed() {
    audio.updateSound();
    if (practices && practices.inside !== away) cut(() => (away = practices.inside));
    if (practices && !practices.inside && location.hash) history.replaceState(null, "", location.pathname + location.search);
    request();
  },
});

function cut(change) {
  box.classList.add("cut");
  setTimeout(() => {
    change();
    box.classList.remove("cut");
    request();
  }, 300);
}
function resize() {
  const W = box.clientWidth,
    H = box.clientHeight,
    D = min(2, devicePixelRatio || 1, sqrt(5.4e6 / (W * H))) * ease;
  L = layout(W, H);
  stage?.resize(W, H, D);
  overlay.width = Math.round(W * D);
  overlay.height = Math.round(H * D);
  pointer.reach = L.tall ? 64 : 104;
  request();
}

function paint() {
  const at = away ? NIGHT : t;
  now = film(at, L, { dir, open, breath: guide.breath });
  if (!stage) return;
  const { sky, air, hills, sun, sea } = now,
    lamp = [sun.x, sun.y, sun.r];
  const row = skyline(...now.span);
  stage.skyline(row);
  const made = arrange(now, L, time, pointer, still),
    // Thunder shakes the crowd and the lines drawn over it together.
    jolt = still ? 0 : (now.flash * 5 + now.storm ** 3 * now.chop * 1.6) * (L.tall ? 0.6 : 1),
    shift = [Math.sin(time * 37) * jolt, Math.cos(time * 43) * jolt];
  const land = { uLayer: hills.flatMap((h) => h.layer), uView: hills.flatMap((h) => h.view), uFar: air.far, uNear: air.near };
  stage.draw({
    sky: { ...sky, uTime: time, uWind: wind, uSun: lamp },
    hills: { ...land, uMist: air.mist, uHaze: now.haze, uWind: wind },
    sea: { ...land, ...sea, uTime: time, uWind: wind, uSun: lamp, uSunCol: sky.uSunCol },
    seeds: buffer,
    behind: made.behind,
    count: made.count,
    shift,
    mirror: [now.line, now.mirror],
    time,
  });
  const dense = overlay.width / L.W;
  pen.setTransform(dense, 0, 0, dense, shift[0] * dense, shift[1] * dense);
  drawInk(pen, now, L, { cycle: guide.cycle, row, time, still });
  root.dataset.second = String(floor(t));
  root.dataset.side = dir > 0 ? "buy" : "sell";
  if (playing && !away && !still) {
    const bar = floor(now.at);
    if (bar > lastBar && bar - lastBar < 4 && bar < bars.length && (now.storm > 0.3 || bar % 2 === 0)) audio.note(bars[bar].close * dir, now.storm);
    lastBar = bar;
  }
}

function request() {
  if (!raf) raf = requestAnimationFrame(frame);
}
function frame(stamp) {
  raf = 0;
  if (document.hidden) {
    last = 0;
    return;
  }
  const dt = last ? min(0.5, (stamp - last) / 1000) : 0.016;
  last = stamp;
  // A slow machine gets a softer picture, not a slower film.
  pace = mix(pace, dt, 0.06);
  if (pace > 0.027 && ease > 0.4 && ++late > 24) {
    ease *= 0.75;
    late = 0;
    pace = 0.016;
    resize();
  }
  const before = t;
  if (still) {
    held += playing && !away ? dt : 0;
    if (held > 7) advance(1);
  } else {
    if (!away) {
      time += playing || abs(push) > 0.01 ? dt : 0;
      const nudge = push * (1 - exp(-dt * 7));
      push -= nudge;
      t += (playing ? dt : 0) + nudge;
      // A new day, and the other side has it.
      if (t >= LENGTH || t < 0) {
        t = (t + LENGTH) % LENGTH;
        dir = -dir;
        lastBar = -1;
      }
      if (playing && t - before < 0.6) {
        const passed = (s) => before < s && t >= s;
        if (STRIKES.some(passed)) audio.thunder(passed(STRIKES[0]) ? 1 : 0.8);
        // Out at the stop, twice. Then a note for every R, and the flower.
        if (PULLED.slice(0, -1).some(passed)) audio.knock();
        LEAVES.forEach((s, n) => passed(s) && audio.leaf(n + 1, n === LEAVES.length - 1));
      }
    } else time += dt;
    wind += (playing || away ? dt : 0) * (0.004 + 0.075 * (now?.storm || 0));
  }
  const want = away && practices.guiding ? 1 : 0;
  open = still || abs(open - want) < 0.0004 ? want : mix(open, want, 1 - exp(-dt * 3.2));
  pointer.x = mix(pointer.x, pointer.tx, 1 - exp(-dt * 14));
  pointer.y = mix(pointer.y, pointer.ty, 1 - exp(-dt * 14));
  pointer.force *= exp(-dt * 1.9);
  guide = practices.tick(dt);
  paint();
  audio.soundStep();
  if (playing || away || pointer.force > 0.01 || abs(push) > 0.01) request();
  else last = 0;
}
function advance(by) {
  held = 0;
  const k = STILLS.reduce((best, s, i) => (abs(s - t) < abs(STILLS[best] - t) ? i : best), 0);
  cut(() => (t = STILLS[(k + by + STILLS.length) % STILLS.length]));
}
const seek = (seconds) => {
  if (still) return advance(Math.sign(seconds));
  push += seconds;
  request();
};

function setPlaying(on) {
  playing = on;
  hold.setAttribute("aria-label", on ? "Pause" : "Play");
  root.classList.toggle("paused", !on);
  audio.updateSound();
  request();
}
hold.onclick = () => setPlaying(!playing);

// Ways to breathe: the ring, the B key, an address like #breathe or #box, and
// the sun or the moon, for whoever thinks to touch it.
const NAMES = { breathe: "", sigh: "sigh", box: "box", body: "body", stop: "stop", grounding: "senses", meditation: "timer" };
const named = () => NAMES[location.hash.slice(1).toLowerCase()];
function breathe(name = "") {
  if (!location.hash) history.replaceState(null, "", "#breathe");
  practices.open(name);
}
$("#breathe").onclick = () => breathe();
addEventListener("hashchange", () => named() !== undefined && breathe(named()));
const onLight = (e) => stage && !away && now?.sky.uDisc > 0.4 && Math.hypot(e.clientX - now.sun.x, e.clientY - now.sun.y) < now.sun.r * 1.2 + 6 && e.clientY < now.line;
box.addEventListener("click", (e) => onLight(e) && breathe());

// Controls step back while nobody is reaching for them.
let resting = 0;
function wake() {
  root.classList.remove("resting");
  clearTimeout(resting);
  resting = setTimeout(() => root.classList.add("resting"), 3600);
}
addEventListener("keydown", (e) => {
  wake();
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "b" || e.key === "B") return practices.inside ? practices.leave() : breathe();
  if (practices.inside) return;
  if (e.key === " " && !e.target.closest("button")) {
    e.preventDefault();
    setPlaying(!playing);
  } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") seek(e.key === "ArrowRight" ? 5 : -5);
});
addEventListener("focusin", wake);
addEventListener("pointerdown", wake);
// Scrolling turns the day by hand.
addEventListener("wheel", (e) => practices.inside || still || seek(clamp(e.deltaY, -120, 120) * 0.011), { passive: true });
addEventListener(
  "pointermove",
  (e) => {
    wake();
    box.style.cursor = onLight(e) ? "pointer" : "";
    if (still) return;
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
});
let timer = 0;
addEventListener("resize", () => {
  clearTimeout(timer);
  timer = setTimeout(resize, 90);
});
resize();
if (named() !== undefined) {
  away = true; // nothing to cut from
  breathe(named());
}
wake();
