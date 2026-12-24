import { exp, sin } from "./math.js";
const $$ = (s) => [...document.querySelectorAll(s)];
export function initAudio(readScene) {
  // Sound is opt-in. The room tone and both bells are the site's own recordings.
  let ac = null,
    master,
    bed,
    room,
    canopy,
    rustle,
    tone,
    enabled = false,
    loaded = false,
    loading,
    ring = null,
    panNode,
    hiss;
  const recordings = ["/audio/ambient.mp3", "/audio/start-bell.mp3", "/audio/bell.mp3"],
    buffers = [];
  function soundUI() {
    for (const b of $$(".sound")) {
      b.setAttribute("aria-pressed", String(enabled));
      if (b.dataset.words) b.textContent = "Sound " + (enabled ? "on" : "off");
    }
  }
  function updateSound() {
    if (!ac) return;
    const silent = !enabled || document.hidden;
    const now = ac.currentTime;
    master.gain.setTargetAtTime(silent ? 0 : 0.78, now, 0.07);
    soundStep();
    if ((silent || readScene().waiting) && ring) {
      ring.gain.setTargetAtTime(0, now, 0.05);
      ring = null;
    }
  }
  function soundStep() {
    if (!ac || !enabled) return;
    const now = ac.currentTime;
    const { inside, paused, storm, night, hush = 0, sceneTime } = readScene();
    const still = inside || paused;
    // Match the quiet recording to the wind and let distant birds recede at dusk.
    const level = inside ? 22 : (18 - 2 * storm - 4 * night) * (1 - 0.88 * hush);
    room.gain.setTargetAtTime(level, now, 0.38);
    canopy.frequency.setTargetAtTime(inside ? 14000 : 12500 - 9600 * night, now, 0.42);
    rustle.gain.setTargetAtTime(still ? 0.009 : (0.018 + 0.089 * storm - 0.01 * night) * (1 - 0.8 * hush), now, 0.26);
    tone.frequency.setTargetAtTime(still ? 310 : 410 + 940 * storm, now, 0.23);
    if (panNode)
      panNode.pan.setTargetAtTime(still ? 0 : 0.48 * sin(sceneTime * 1.68) * storm, now, 0.28);
  }
  async function prepare() {
    ac = new AudioContext();
    master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);
    room = ac.createGain();
    room.gain.value = 0;
    room.connect(master);
    canopy = ac.createBiquadFilter();
    canopy.type = "lowpass";
    canopy.frequency.value = 14000;
    canopy.Q.value = -3;
    canopy.connect(room);
    tone = ac.createBiquadFilter();
    tone.type = "bandpass";
    tone.frequency.value = 380;
    tone.Q.value = 0.8;
    rustle = ac.createGain();
    rustle.gain.value = 0;
    tone.connect(rustle);
    if (ac.createStereoPanner) {
      panNode = ac.createStereoPanner();
      rustle.connect(panNode);
      panNode.connect(master);
    } else rustle.connect(master);
    const buf = (hiss = ac.createBuffer(2, ac.sampleRate * 6, ac.sampleRate));
    for (let i = 0; i < 2; i++) {
      const wave = buf.getChannelData(i);
      for (let j = 0; j < wave.length; j++) wave[j] = Math.random() * 2 - 1;
    }
    const leaf = ac.createBufferSource();
    leaf.buffer = buf;
    leaf.loop = true;
    leaf.connect(tone);
    leaf.start();
    await Promise.all(
      recordings.map(async (data, i) => {
        const response = await fetch(data);
        if (!response.ok) throw new Error("Unable to load " + data);
        buffers[i] = await ac.decodeAudioData(await response.arrayBuffer());
      }),
    );
    bed = ac.createBufferSource();
    bed.buffer = buffers[0];
    bed.loop = true;
    bed.connect(canopy);
    bed.start(0, 2);
    loaded = true;
  }
  function chime(end) {
    if (!enabled || !loaded || document.hidden) return;
    const bell = ac.createBufferSource();
    bell.buffer = buffers[end ? 2 : 1];
    if (ring) ring.gain.setTargetAtTime(0, ac.currentTime, 0.07);
    ring = ac.createGain();
    ring.gain.value = end ? 0.079 : 0.24;
    bell.connect(ring);
    ring.connect(master);
    bell.start();
  }
  // As price moves, each new bar sounds a soft wooden note at its height.
  const scale = [0, 2, 4, 7, 9];
  function note(tick, weight) {
    if (!enabled || !loaded || document.hidden) return;
    const n = Math.round((tick + 24) / 8),
      pitch = 174.6 * 2 ** ((scale[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12),
      now = ac.currentTime;
    for (const [k, level] of [[1, 1], [3.98, 0.16]]) {
      const osc = ac.createOscillator(),
        env = ac.createGain();
      osc.frequency.value = pitch * k;
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(level * (0.028 + 0.05 * weight), now + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, now + (0.5 + 0.7 * exp(-pitch / 500)) / k ** 0.5);
      osc.connect(env);
      env.connect(master);
      osc.start(now);
      osc.stop(now + 1.4);
    }
  }
  // A stop: one low knock on wood, and gone.
  function knock() {
    if (!enabled || !loaded || document.hidden) return;
    const now = ac.currentTime;
    for (const [from, to, level, length] of [[148, 62, 0.34, 0.42], [420, 210, 0.05, 0.09]]) {
      const osc = ac.createOscillator(),
        env = ac.createGain();
      osc.frequency.setValueAtTime(from, now);
      osc.frequency.exponentialRampToValueAtTime(to, now + length * 0.5);
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(level, now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, now + length);
      osc.connect(env);
      env.connect(master);
      osc.start(now);
      osc.stop(now + length + 0.05);
    }
  }
  // A leaf for every R: each is the next note of one chord. At the target the
  // whole chord opens.
  const chord = [261.6, 392, 523.2, 659.3, 784];
  function leaf(n, last) {
    if (!enabled || !loaded || document.hidden) return;
    const now = ac.currentTime;
    (last ? chord : [chord[(n - 1) % chord.length]]).forEach((pitch, i) => {
      for (const [k, level] of [[1, 1], [2, 0.22], [3.01, 0.07]]) {
        const osc = ac.createOscillator(),
          env = ac.createGain(),
          start = now + i * 0.085,
          long = (last ? 4.2 : 2) / k ** 0.6;
        osc.frequency.value = pitch * k;
        env.gain.setValueAtTime(0, start);
        env.gain.linearRampToValueAtTime(level * (last ? 0.075 : 0.085), start + 0.02);
        env.gain.exponentialRampToValueAtTime(0.0001, start + long);
        osc.connect(env);
        env.connect(master);
        osc.start(start);
        osc.stop(start + long + 0.05);
      }
    });
  }
  // Thunder: a crack, then the same noise rolling away underneath it.
  function thunder(weight) {
    if (!enabled || !loaded || document.hidden) return;
    const now = ac.currentTime;
    for (const [delay, from, to, level, length] of [[0.02, 2600, 300, 0.2, 0.5], [0.12, 320, 46, 0.95, 4.6]]) {
      const noise = ac.createBufferSource(),
        low = ac.createBiquadFilter(),
        env = ac.createGain();
      noise.buffer = hiss;
      low.type = "lowpass";
      low.frequency.setValueAtTime(from, now + delay);
      low.frequency.exponentialRampToValueAtTime(to, now + delay + length);
      env.gain.setValueAtTime(0, now + delay);
      env.gain.linearRampToValueAtTime(level * weight, now + delay + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, now + delay + length);
      noise.connect(low);
      low.connect(env);
      env.connect(master);
      noise.start(now + delay, delay * 9);
      noise.stop(now + delay + length + 0.1);
    }
  }
  for (const b of $$(".sound"))
    b.onclick = async () => {
      enabled = !enabled;
      soundUI();
      try {
        if (!loading) loading = prepare();
        if (enabled) await ac.resume();
        updateSound();
        await loading;
      } catch (err) {
        enabled = false;
        loading = null;
        loaded = false;
        await ac?.close().catch(() => {});
        ac = null;
        soundUI();
        if (b.dataset.words) b.textContent = "Retry sound";
        console.error(err);
      }
    };
  soundUI();

  return { chime, note, knock, leaf, thunder, updateSound, soundStep };
}
