import { desk, instruments } from "./instruments.js";
import { WAITING, levels } from "./score.js";
const $$ = (s) => [...document.querySelectorAll(s)];
// Sound is opt-in. The film plays its own score. The breathing practices have a
// recording of a forest and two of a bowl, and only somebody who goes in there
// with the sound on has to fetch them.
const FOREST = "/audio/ambient.mp3",
  OPENING = "/audio/start-bell.mp3",
  CLOSING = "/audio/bell.mp3";
// A little air under the forest.
const INSIDE = { wind: 0.1, gust: 310 };

export function initAudio(readScene) {
  let ac = null,
    master,
    kit = null,
    forest = null,
    enabled = false,
    loading = null,
    ring = null,
    last = 0,
    asked = {},
    bowls = {};
  function soundUI() {
    for (const b of $$(".sound")) {
      b.setAttribute("aria-pressed", String(enabled));
      if (b.dataset.words) b.textContent = "Sound " + (enabled ? "on" : "off");
    }
  }
  const recording = (name) =>
    (asked[name] ||= (async () => {
      const response = await fetch(name);
      if (!response.ok) throw new Error("Unable to load " + name);
      return ac.decodeAudioData(await response.arrayBuffer());
    })());
  async function prepare() {
    ac = new AudioContext();
    master = desk(ac);
    master.gain.value = 0;
    kit = await instruments(ac, master, await recording(OPENING));
  }
  async function woods() {
    if (forest) return;
    forest = ac.createGain();
    forest.gain.value = 0;
    forest.connect(master);
    try {
      const [bed, opening, closing] = await Promise.all([FOREST, OPENING, CLOSING].map(recording)),
        trees = ac.createBufferSource();
      bowls = { opening, closing };
      trees.buffer = bed;
      trees.loop = true;
      trees.connect(forest);
      trees.start(0, 2);
    } catch (error) {
      forest = null;
      delete asked[FOREST];
      delete asked[CLOSING];
      console.error(error);
    }
  }
  function updateSound() {
    if (!ac) return;
    const { inside, waiting } = readScene(),
      silent = !enabled || document.hidden,
      now = ac.currentTime;
    master.gain.setTargetAtTime(silent ? 0 : 0.78, now, 0.07);
    if (inside && enabled) woods();
    last = 0;
    soundStep();
    if ((silent || waiting) && ring) {
      ring.gain.setTargetAtTime(0, now, 0.05);
      ring = null;
    }
  }
  // Follows the film, some twenty times a second.
  function soundStep() {
    if (!kit || !enabled) return;
    const now = ac.currentTime;
    if (now - last < 0.04) return;
    last = now;
    const { t, dir, rest, still, paused, inside } = readScene();
    forest?.gain.setTargetAtTime(inside ? 22 : 0, now, 0.38);
    // A still picture has no fuse to burn.
    if (inside || paused) kit.set(inside ? INSIDE : WAITING, now, 0.4);
    else kit.set({ ...levels(t, dir, rest), ...(still && { fuse: 0 }) }, now);
  }
  function play(cue, dir) {
    if (kit && enabled && !document.hidden) kit[cue.play]({ ...cue, notes: cue.notes?.(dir) }, ac.currentTime + 0.01);
  }
  // The bowl at the start and the end of a practice.
  function chime(end) {
    if (!enabled || !bowls.opening || document.hidden) return;
    const bell = ac.createBufferSource();
    bell.buffer = end ? bowls.closing : bowls.opening;
    if (ring) ring.gain.setTargetAtTime(0, ac.currentTime, 0.07);
    ring = ac.createGain();
    ring.gain.value = end ? 0.079 : 0.24;
    bell.connect(ring);
    ring.connect(master);
    bell.start();
  }
  for (const b of $$(".sound"))
    b.onclick = async () => {
      enabled = !enabled;
      soundUI();
      try {
        loading ||= prepare();
        if (enabled) await ac.resume();
        updateSound();
        await loading;
        updateSound();
      } catch (err) {
        enabled = false;
        loading = kit = forest = null;
        asked = {};
        bowls = {};
        await ac?.close().catch(() => {});
        ac = null;
        soundUI();
        if (b.dataset.words) b.textContent = "Retry sound";
        console.error(err);
      }
    };
  soundUI();

  return { chime, play, updateSound, soundStep };
}
