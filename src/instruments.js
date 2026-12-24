import { exp, max, min, mix, random, sin, sqrt, TAU } from "./math.js";

// What the film is played on, all of it made here except the bowl. It works in
// any audio context, so a whole day can also be rendered in one go and measured.
const RATE = 24000;

// The way out: a level, then something to catch the thunder.
export function desk(ac) {
  const master = ac.createGain(),
    limit = ac.createDynamicsCompressor();
  limit.threshold.value = -9;
  limit.knee.value = 6;
  limit.ratio.value = 14;
  limit.attack.value = 0.003;
  limit.release.value = 0.22;
  master.connect(limit);
  limit.connect(ac.destination);
  return master;
}

export async function instruments(ac, out, bowl) {
  const roll = random(610),
    white = () => roll() * 2 - 1;
  const gain = (to, level = 0) => {
    const g = ac.createGain();
    g.gain.value = level;
    g.connect(to);
    return g;
  };
  const filter = (to, type, frequency, Q = 0.7) => {
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    f.connect(to);
    return f;
  };
  // Making the longer ones takes a moment. The film gets a turn in between.
  const pause = () => new Promise((ok) => setTimeout(ok));
  // A stretch of sound, made once. One that repeats is folded over its own
  // start, so there is no seam.
  function made(seconds, make, repeats, rate = RATE) {
    const n = Math.floor(seconds * rate),
      lap = repeats ? Math.floor(0.6 * rate) : 0,
      buffer = ac.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) {
      const next = make(c),
        data = buffer.getChannelData(c),
        all = new Float32Array(n + lap);
      for (let i = 0; i < all.length; i++) all[i] = next(i / rate);
      for (let i = 0; i < n; i++) data[i] = i < lap ? all[i] * sqrt(i / lap) + all[n + i] * sqrt(1 - i / lap) : all[i];
    }
    return buffer;
  }
  function always(buffer, to) {
    const s = ac.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.connect(to);
    s.start();
  }

  // Somewhere for the notes to ring. An echo has to be made at the context's own
  // rate.
  const space = ac.createConvolver();
  space.buffer = made(3.2, () => {
    let low = 0;
    return (t) => (low += (white() - low) * mix(0.5, 0.07, min(1, t / 1.5))) * exp(-t * 1.9) * min(1, t * 80);
  }, false, ac.sampleRate);
  space.connect(out);

  // Water. Each wave comes in quicker than it runs out, no two are the same
  // size, and one ear hears it a moment before the other.
  const water = (every, count, rise, fall, rest, foam) => {
    const long = every * count,
      waves = Array.from({ length: count }, (_, k) => [every * (k + 0.5 * roll()), 0.55 + 0.45 * roll()]);
    return made(long, (c) => {
      const shape = Float32Array.from({ length: Math.ceil(long * 100) + 2 }, (_, i) =>
        waves.reduce((sum, [at, size]) => {
          const d = (((i / 100 - at - c * 0.22) % long) + long) % long;
          return sum + size * (d < rise ? sin((d / rise) * (TAU / 4)) ** 2 : exp((rise - d) / fall));
        }, 0),
      );
      let deep = 0,
        body = 0,
        wash = 0;
      return (t) => {
        const u = (t % long) * 100,
          i = Math.floor(u),
          wave = min(1.2, mix(shape[i], shape[i + 1], u - i)),
          x = white();
        deep += (x - deep) * 0.035;
        body += (x - body) * mix(0.07, 0.3, wave);
        wash += (x - wash) * 0.34;
        return deep * 1.5 * (rest + wave) + body * 0.62 * (rest * 0.4 + wave) + (x - wash) * foam * wave * wave;
      };
    }, true);
  };
  const calm = gain(out),
    rough = gain(out);
  await pause();
  always(water(4.4, 4, 1.7, 1.5, 0.22, 0.015), calm);
  await pause();
  always(water(2.3, 7, 0.75, 0.95, 0.4, 0.1), rough);
  await pause();

  // Air, from a breath to a gale, and the rain in it.
  const hiss = made(6, () => white, true),
    sway = ac.createStereoPanner?.(),
    wind = gain(sway || out),
    gust = filter(wind, "bandpass", 400, 0.8),
    rain = gain(out);
  sway?.connect(out);
  always(hiss, gust);
  always(hiss, filter(rain, "highpass", 2800, 0.5));

  // A fuse: a thin hiss with something catching in it.
  const fuse = gain(out),
    spit = filter(fuse, "highpass", 1500, 0.6);
  always(
    made(5, () => {
      let low = 0,
        spark = 0,
        dies = 0.99,
        flare = 0;
      return () => {
        const x = white();
        low += (x - low) * 0.6;
        flare += (roll() - 0.5 - flare) * 0.002;
        if (roll() < 17 / RATE) {
          spark = 0.35 + 0.65 * roll();
          dies = exp(-1 / (RATE * (0.0015 + 0.006 * roll())));
        }
        spark *= dies;
        return (x - low) * (0.3 + 3 * Math.abs(flare)) + x * spark;
      };
    }, true),
    spit,
  );

  // Held notes: home under everything, a chord over it, and the two voices.
  const held = (to, type, spread, level = 1) => {
    const g = gain(to, level);
    return [-spread, spread].map((cents) => {
      const o = ac.createOscillator();
      o.type = type;
      o.detune.value = cents;
      o.connect(g);
      o.start();
      return o;
    });
  };
  const slow = (rate, depth, ...params) => {
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.frequency.value = rate;
    g.gain.value = depth;
    o.connect(g);
    params.forEach((p) => g.connect(p));
    o.start();
  };
  const drone = gain(out),
    dark = filter(drone, "lowpass", 460, 0.4),
    home = [0.5, 0.3, 0.2].map((level) => held(dark, "triangle", 2.5, level));
  const pad = gain(out),
    ring = gain(space, 0.5),
    swells = gain(pad, 1),
    lid = filter(swells, "lowpass", 600, 0.4),
    chord = [0.33, 0.27, 0.2].map((level) => held(lid, "sawtooth", 5, level));
  pad.connect(ring);
  slow(0.13, 0.16, swells.gain);
  slow(0.083, 90, dark.frequency);
  const split = gain(out),
    apart = gain(space, 0.6),
    voices = [0, 1].map(() => [held(split, "sine", 1.5, 0.4), held(split, "triangle", 2, 0.13)]);
  split.connect(apart);
  slow(4.7, 4, ...voices.flat(2).map((o) => o.detune));

  // Set everything that lasts. Whatever is not mentioned goes quiet.
  function set(to, at = ac.currentTime, pace = 0.12) {
    const go = (param, value, slowly = pace) => param.setTargetAtTime(value, at, slowly);
    const { calm: still = 0, rough: high = 0, wind: air = 0, gust: tone = 400, rain: wet = 0, burn = 0, bright = 0 } = to;
    go(calm.gain, 0.062 * still);
    go(rough.gain, 0.2 * high);
    go(wind.gain, 0.09 * air);
    go(gust.frequency, tone);
    if (sway) go(sway.pan, 0.45 * sin(at * 0.9) * min(1, air), 0.3);
    go(rain.gain, 0.022 * wet);
    go(fuse.gain, 0.17 * (to.fuse || 0), 0.05);
    go(spit.frequency, mix(1200, 3000, burn), 0.08);
    go(drone.gain, 0.034 * (to.drone || 0));
    go(pad.gain, 0.08 * (to.pad || 0), max(pace, 0.25));
    go(lid.frequency, mix(420, 1900, bright), 0.3);
    go(split.gain, 0.034 * (to.split || 0));
    to.low?.forEach((f, i) => home[i].forEach((o) => go(o.frequency, f, 0.3)));
    to.chord?.forEach((f, i) => chord[i].forEach((o) => go(o.frequency, f, 0.3)));
    to.voices?.forEach((f, i) => voices[i].forEach((pair, k) => pair.forEach((o) => go(o.frequency, f * (k + 1), 0.06))));
  }

  // One struck note: a few partials, each dying at its own speed.
  // Higher ones sound louder than they are, so they are played softer.
  const echo = gain(space, 1);
  function strike(f, force, at, partials, { attack = 0.005, send = 0.4 } = {}) {
    const level = force * (440 / f) ** 0.3,
      mouth = gain(out, 1),
      far = gain(echo, send);
    for (const [ratio, part, long] of partials) {
      const o = ac.createOscillator(),
        env = ac.createGain();
      o.frequency.value = f * ratio;
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(level * part, at + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, at + attack + long);
      o.connect(env);
      env.connect(mouth);
      env.connect(far);
      o.start(at);
      o.stop(at + attack + long + 0.02);
    }
  }
  // A thud that falls in pitch.
  function thud(from, to, level, long, at) {
    const o = ac.createOscillator(),
      env = gain(out, 0);
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + long * 0.5);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(env);
    o.start(at);
    o.stop(at + long + 0.03);
  }
  function puff(type, from, to, level, long, at) {
    const s = ac.createBufferSource(),
      env = gain(out, 0),
      f = filter(env, type, from, 0.6);
    s.buffer = hiss;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + long);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(f);
    s.start(at, 1);
    s.stop(at + long + 0.03);
  }

  await pause();
  // Thunder: a crack, then several rolls of it arriving from further away.
  const rolls = [[0, 1], [0.16, 0.8], [0.5, 0.9], [1.05, 0.6], [1.7, 0.62], [2.6, 0.36], [3.6, 0.2]];
  const storm = made(6.4, (c) => {
    let low = 0,
      lower = 0;
    return (t) => {
      let force = 0;
      for (const [start, size] of rolls) {
        const d = t - start - c * 0.03;
        if (d > 0) force += size * min(1, d * 30) * exp(-d * 2.3);
      }
      low += (white() - low) * mix(0.3, 0.025, min(1, t / 1.1));
      lower += (low - lower) * mix(0.8, 0.09, min(1, t / 1.6));
      return lower * force * 1.5 * min(1, (6.4 - t) * 2);
    };
  });

  return {
    set,
    // A pale candle rings and a dark one is wood.
    candle({ notes, weight, up }, at) {
      const level = 0.08 * (0.45 + 0.55 * weight);
      notes.forEach((f, i) => {
        const last = i === notes.length - 1;
        strike(f, last ? level : level * 0.5, at + i * 0.075, up
          ? [[1, 1, 1.3], [2, 0.24, 0.8], [3.98, 0.12, 0.2]]
          : [[1, 1, 0.85], [2, 0.1, 0.4], [3.98, 0.18, 0.09]]);
        if (last && weight > 1.2) strike(f / 2, level * min(0.8, weight - 1), at + i * 0.075, [[1, 1, 0.9]], { send: 0.2 });
      });
    },
    seed({ notes }, at) {
      thud(170, 58, 0.24, 0.24, at);
      puff("lowpass", 900, 200, 0.12, 0.12, at);
      strike(notes[0], 0.085, at + 0.05, [[1, 1, 2.4], [2, 0.3, 1.5], [3, 0.1, 0.8]], { attack: 0.012, send: 0.6 });
    },
    snuff(_, at) {
      thud(150, 60, 0.36, 0.44, at);
      thud(430, 230, 0.12, 0.12, at);
      puff("highpass", 1600, 5200, 0.07, 0.3, at);
    },
    leaf({ notes, weight }, at) {
      const all = notes.length > 1;
      notes.forEach((f, i) =>
        strike(f, (all ? 0.075 : 0.12) * weight, at + i * 0.085, [[1, 1, all ? 5 : 2.8], [2, 0.24, all ? 3 : 1.6], [3.01, 0.08, 1]], { attack: 0.014, send: 0.7 }),
      );
    },
    star({ notes, weight }, at) {
      strike(notes[0], 0.05 * weight, at, [[1, 1, 2.6], [2.76, 0.12, 0.5], [5.4, 0.04, 0.15]], { attack: 0.004, send: 0.9 });
    },
    // The first of the three strikes on the recording, tuned up a quarter of a
    // semitone to F.
    bell({ weight }, at) {
      const s = ac.createBufferSource(),
        g = gain(out, 1.5 * weight);
      s.buffer = bowl;
      s.playbackRate.value = 1.0142;
      s.connect(g);
      g.connect(gain(space, 0.8));
      s.start(at, 0, 3.3);
    },
    thunder({ weight }, at) {
      const s = ac.createBufferSource(),
        g = gain(out, 0.32 * weight);
      s.buffer = storm;
      s.playbackRate.value = weight < 1 ? 0.88 : 1;
      s.connect(g);
      g.connect(gain(space, 0.3));
      s.start(at + 0.03);
      puff("lowpass", 4200, 500, 0.11 * weight, 0.4, at + 0.01);
    },
  };
}
