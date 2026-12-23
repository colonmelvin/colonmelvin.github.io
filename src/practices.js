import { clamp, floor, mix, sin, smooth } from "./math.js";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];

const PRACTICES = {
  sigh: {
    title: "Guided sigh",
    rounds: 3,
    beats: [["Inhale", 2.5, 0, 0.74], ["Sip in", 1, 0.74, 1], ["Exhale", 7, 1, 0]],
  },
  box: {
    title: "Box breathing",
    rounds: 4,
    beats: [["Inhale", 4, 0, 1], ["Hold", 4, 1, 1], ["Exhale", 4, 1, 0], ["Hold", 4, 0, 0]],
  },
  stop: {
    title: "STOP",
    steps: [
      ["Stop", "Pause before you act."],
      ["Take a breath", "Feel your feet on the ground."],
      ["Observe", "What are you feeling? What story are you telling yourself?"],
      ["Proceed", "Choose your next move."],
    ],
  },
  senses: {
    title: "Grounding",
    steps: [
      ["See", "Name five things you can see."],
      ["Hear", "Listen for four different sounds."],
      ["Feel", "Notice three things you can feel."],
      ["Smell", "Find two scents around you."],
      ["Taste", "Notice one taste in your mouth."],
    ],
  },
  body: {
    title: "Body scan",
    seconds: 5,
    steps: [
      ["Face", "Notice your forehead and jaw."],
      ["Neck", "Let your shoulders settle."],
      ["Chest", "Feel the rise and fall of your chest."],
      ["Belly", "Notice your belly as you breathe."],
      ["Hips", "Feel the support beneath you."],
      ["Legs", "Notice your thighs and calves."],
      ["Feet", "Feel the soles of your feet."],
    ],
  },
};

export function initPractices({ reduced, chime, changed }) {
  const dialog = $("#practice"),
    about = $("#about"),
    cue = $("#cue"),
    detail = $("#detail");
  let now = null, // the running practice
    chosen = null, // what "Again" repeats
    opener = null,
    elapsed = 0,
    idle = 0,
    position = 0,
    waiting = false,
    guiding = false, // the ring is up
    latest = "sigh",
    inside = false;
  const write = (a, b, c) => {
    if (about.textContent !== a) about.textContent = a;
    if (cue.textContent !== b) cue.textContent = b;
    if (detail.textContent !== c) detail.textContent = c;
  };
  function show(view, focus) {
    dialog.dataset.view = view;
    for (const el of $$("#practice .controls")) el.hidden = el.dataset.view !== view;
    // A ticking clock should not be read out every second.
    cue.setAttribute("aria-live", now?.duration ? "off" : "polite");
    $(focus)?.focus({ preventScroll: true });
    changed();
  }
  function begin(item) {
    now = chosen = item;
    elapsed = 0;
    position = 0;
    waiting = false;
    $("#hold").textContent = "Pause";
    if (item.steps && !item.seconds) {
      stepTo(0);
      show("steps", "#next");
    } else {
      read();
      show("during", "#hold");
    }
    chime(false);
  }
  function stepTo(k) {
    position = k;
    const { title, steps } = now;
    write(`${title}, ${k + 1} of ${steps.length}`, ...steps[k]);
    $("#previous").disabled = k === 0;
    $("#next").textContent = k === steps.length - 1 ? "Finish" : "Next";
  }
  function finish() {
    now = null;
    write("Done", "Rest", "Stay as long as you like.");
    show("done", "#repeat");
    chime(true);
  }
  // Put the current moment into words. Returns how full the breath is and how
  // far round the circle has gone.
  function read() {
    const rest = { breath: 0.55 + 0.3 * sin(idle * 0.78), cycle: 0 };
    if (!now) return rest;
    const held = (word, text) => (waiting ? ["Paused", "Resume when you’re ready."] : [word, text]);
    if (now.duration) {
      const left = Math.ceil(now.duration - elapsed);
      if (left <= 0) return finish(), rest;
      write("Meditation", ...held(`${floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, "Breathe at your own pace."));
      return { ...rest, cycle: clamp(elapsed / now.duration) };
    }
    if (now.steps) {
      const wide = 0.86 + 0.08 * sin(idle * 0.78);
      if (!now.seconds) return { breath: wide, cycle: (position + 1) / now.steps.length };
      const k = floor(elapsed / now.seconds);
      if (k >= now.steps.length) return finish(), rest;
      write(`${now.title}, ${k + 1} of ${now.steps.length}`, ...held(...now.steps[k]));
      return { breath: wide, cycle: elapsed / (now.seconds * now.steps.length) };
    }
    const total = now.beats.reduce((s, b) => s + b[1], 0),
      lap = floor(elapsed / total);
    if (lap >= now.rounds) return finish(), rest;
    let t = elapsed - lap * total;
    const cycle = t / total;
    for (const [word, seconds, from, to] of now.beats) {
      if (t < seconds) {
        write(`${now.title}, ${lap + 1} of ${now.rounds}`, ...held(word, String(Math.ceil(seconds - t))));
        return { breath: mix(from, to, smooth(t / seconds)), cycle };
      }
      t -= seconds;
    }
    return rest;
  }
  function menu() {
    now = null;
    waiting = false;
    guiding = false;
    write("", "Take a breath", "");
    show("menu", `[data-start=${latest}]`);
  }
  function enter(from) {
    opener = from;
    inside = true;
    dialog.showModal();
    document.documentElement.classList.add("held");
    menu();
  }
  function choose(id) {
    latest = id;
    guiding = true;
    if (id === "timer") {
      now = null;
      write("Meditation", "How long?", "Minutes");
      show("durations", "[data-minutes]");
    } else begin(PRACTICES[id]);
  }
  function leave() {
    if (!inside) return;
    inside = false;
    guiding = false;
    now = null;
    waiting = false;
    dialog.close();
    document.documentElement.classList.remove("held");
    opener?.focus({ preventScroll: true });
    changed();
  }
  const back = () => (dialog.dataset.view === "menu" ? leave() : menu());
  for (const b of $$("[data-start]")) b.onclick = () => choose(b.dataset.start);
  for (const b of $$("[data-minutes]")) b.onclick = () => begin({ duration: b.dataset.minutes * 60 });
  $("#previous").onclick = () => {
    if (position) stepTo(position - 1);
    if (!position) $("#next").focus();
    changed();
  };
  $("#next").onclick = () => {
    if (position === now.steps.length - 1) finish();
    else stepTo(position + 1);
    changed();
  };
  $("#hold").onclick = () => {
    waiting = !waiting;
    $("#hold").textContent = waiting ? "Resume" : "Pause";
    changed();
  };
  $("#end").onclick = $("#another").onclick = menu;
  $("#practice .leave").onclick = back;
  $("#repeat").onclick = () => begin(chosen);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    back();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && now && !waiting && dialog.dataset.view === "during") $("#hold").click();
  });
  return {
    // Straight in: to the list, or to one practice by name.
    open(name) {
      if (!inside) enter($("#breathe"));
      if (PRACTICES[name] || name === "timer") choose(name);
    },
    leave,
    tick(dt) {
      if (!waiting) {
        if (!reduced) idle += dt;
        if (now) elapsed += dt;
      }
      return read();
    },
    get inside() {
      return inside;
    },
    get guiding() {
      return guiding;
    },
    get waiting() {
      return waiting;
    },
    get running() {
      return Boolean(now) && !waiting && dialog.dataset.view === "during";
    },
  };
}
