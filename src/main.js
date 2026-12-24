import { TAU, abs, clamp, cos, exp, floor, min, mix, sqrt } from "./math.js";
import { createStage } from "./stage.js";
import { arrange, buffer } from "./crowd.js";
import { END, NIGHT, STILLS, film, layout } from "./film.js";
import { skyline } from "./terrain.js";
import { drawInk } from "./ink.js";
import { initAudio } from "./audio.js";
import { CUES } from "./score.js";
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
  t = still ? STILLS[0] : clamp(+asked.get("t") || 0, 0, END),
  dir = asked.get("side") === "sell" ? -1 : 1,
  day = 0,
  ended = 0,
  rest = 0,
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
  guide = { breath: 0.6, cycle: 0 };
const pointer = { x: 0, y: 0, tx: 0, ty: 0, force: 0, reach: 90 };

const audio = initAudio(() => ({ t, dir, rest, still, paused: !playing, inside: practices.inside, waiting: practices.waiting }));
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
  now = film(at, L, { dir, open, breath: guide.breath, kept: day > 0, rest });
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
    held += playing && !away && !over() ? dt : 0;
    if (held > 7) advance(1);
  } else {
    if (!away) {
      time += playing || abs(push) > 0.01 ? dt : 0;
      const nudge = push * (1 - exp(-dt * 7));
      push -= nudge;
      t = min(END, t + (playing ? dt : 0) + nudge);
      // Wound back past its start, a day is the end of the one before.
      if (t < 0 && day) turn(-1, END + t);
      t = clamp(t, 0, END);
      // Not while somebody is winding it.
      if (playing && abs(push) < 0.4) for (const c of CUES) if (before < c.t && t >= c.t) audio.play(c, dir);
    } else time += dt;
    wind += (playing || away ? dt : 0) * (0.004 + 0.075 * (now?.storm || 0));
  }
  // The film is over but the night is not. The flower breathes, eleven seconds
  // to a breath.
  ended = over() && !away ? ended + dt : 0;
  rest = mix(rest, ended && !still ? 0.5 - 0.5 * cos((ended * TAU) / 11) : 0, 1 - exp(-dt * 3));
  if (over() !== root.classList.contains("over")) showState();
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
const over = () => t >= END;
// The next day, or the one before it. Each time, the other side has it.
function turn(by, at) {
  day += by;
  dir = -dir;
  t = at;
}
function advance(by) {
  held = 0;
  if (over() && by > 0) return cut(() => turn(1, STILLS[0]));
  const k = STILLS.reduce((best, s, i) => (abs(s - t) < abs(STILLS[best] - t) ? i : best), 0);
  cut(() => (t = STILLS[clamp(k + by, 0, STILLS.length - 1)]));
}
const seek = (seconds) => {
  if (still) return advance(Math.sign(seconds));
  push += seconds;
  request();
};

function showState() {
  const done = over();
  root.classList.toggle("over", done);
  root.classList.toggle("paused", done || !playing);
  hold.setAttribute("aria-label", done ? "Play the next day" : playing ? "Pause" : "Play");
}
function setPlaying(on) {
  if (on && over()) still ? advance(1) : turn(1, 0);
  playing = on;
  showState();
  audio.updateSound();
  request();
}
const press = () => setPlaying(over() || !playing);
hold.onclick = press;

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
const near = (e, { x, y, r }) => stage && !away && e.clientY < now.line && Math.hypot(e.clientX - x, e.clientY - y) < r * 1.2 + 6;
const onLight = (e) => now?.sky.uDisc > 0.4 && near(e, now.sun);
// The last flower is where the next day comes from.
const onFlower = (e) => over() && near(e, now.head);
box.addEventListener("click", (e) => (onLight(e) ? breathe() : onFlower(e) && press()));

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
    press();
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
    box.style.cursor = onLight(e) || onFlower(e) ? "pointer" : "";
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
