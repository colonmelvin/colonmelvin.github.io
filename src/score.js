import { MINOR, abs, clamp, exp, floor, hill, max, min, mix, round, step } from "./math.js";
import { CELL, MARK, TRADES, bars, study, volume } from "./session.js";
import { AWAY, END, LEAVES, PLANTED, PULLED, STRIKES, close, gale, swell, when } from "./film.js";

// What the film sounds like. The forest belongs to the breathing practices.
// This has only what is on the screen: the water is as loud as the waves are
// high, every candle is a note at its price, and a fuse burns for as long as a
// trade is going wrong.
//
// There are five notes. The busiest price of the day is home, which is F while
// buyers have it and D while sellers do: the same notes from the other side.
const FIVE = [0, 2, 4, 7, 9];
const semitone = (i) => FIVE[((i % 5) + 5) % 5] + 12 * floor(i / 5);
export const pitch = (n) => 174.614 * 2 ** (mix(semitone(floor(n)), semitone(floor(n) + 1), n - floor(n)) / 12);
const HOME = study.at(-1).poc * CELL;
// How many notes from home a price is. Close to home a few ticks are heard. Far
// from it, it takes more.
const away = (ticks) => Math.sign(ticks) * round(9.5 * (1 - exp(-abs(ticks) / 60)));
export const spot = (tick, dir) => (dir > 0 ? 5 : 9) + dir * away(tick - HOME);

// The ladder in notes. A rung is the same note wherever it is measured, so the
// two pullbacks, the climb and the five stars are all one tune.
const RUNGS = { 0: [0, 0], 0.382: [4, -5], 0.5: [5, -7], 0.618: [7, -9], 1: [12, -12] };
const rung = (v, dir, octave = 0) => (dir > 0 ? 698.456 : 1174.659) * 2 ** (RUNGS[v][dir > 0 ? 0 : 1] / 12 + octave);

// A stop leaves a hole in everything but the water.
const hole = (t) => max(...PULLED.slice(0, -1).map((s) => hill(s - 0.05, s + 0.08, s + 0.9, s + 2.6, t)));

// Everything that happens once: when, what plays it, and which notes.
export const CUES = [];
const cue = (t, play, notes, weight = 1, more) => CUES.push({ t, play, notes, weight, ...more });

// The same bowl that opens and closes a breathing practice opens and closes
// the session.
cue(10, "bell");
cue(66, "bell");
// Candles sound as they close, at an even pace however fast they come, and half
// as often while price goes nowhere. A big one runs through the notes it
// covered, and volume gives it weight.
// The bell has a moment to itself.
let sounded = 10.6,
  was = bars[0].open;
bars.forEach((b, i) => {
  const t = when(i + 1),
    from = was;
  if (hole(t) > 0.4 || t - sounded < (away(b.close - HOME) === away(from - HOME) ? 0.84 : 0.42)) return;
  sounded = t;
  was = b.close;
  cue(t, "candle", (dir) => {
    const a = spot(from, dir),
      z = spot(b.close, dir),
      n = min(2, abs(z - a) - 1);
    return [...Array.from({ length: max(0, n) }, (_, k) => pitch(round(mix(a, z, (k + 1) / (n + 1))))), pitch(z)];
  }, volume[i] * (1 - 0.7 * hill(36, 37, 40.4, 41, t)), { up: b.up });
});
// Three seeds go in. Two roots burn to the tip. The third makes a leaf for each
// R, the next note of one chord every time, and all of it when it flowers.
TRADES.forEach((q, k) => cue(PLANTED[k], "seed", (dir) => [pitch(spot(q.entry, dir))]));
PULLED.slice(0, -1).forEach((t) => cue(t, "snuff"));
LEAVES.forEach((t, n) => cue(t, "leaf", (dir) => (n < 3 ? [dir > 0 ? [5, 7, 8][n] : [9, 7, 5][n]] : dir > 0 ? [0, 3, 5, 7, 8, 10] : [9, 7, 5, 4, 2, -1]).map(pitch)));
STRIKES.forEach((t, i) => cue(t, "thunder", null, i ? 0.8 : 1));
// Where each pullback stops.
for (const bar of [MARK.rest, MARK.hold]) cue(when(bar + 0.5), "star", (dir) => [rung(0.382, dir)], 1.2);
// The same climb at three sizes, each one bigger and so an octave lower.
for (let size = 0; size < 3; size++)
  [0, 0.618, 0.382, 1].forEach((v, k) => cue(AWAY[0] + 0.3 + ((AWAY[1] - AWAY[0]) * size) / 3 + k * 0.44, "star", (dir) => [rung(v, dir, -size)], 0.75 - 0.1 * size));
// Five stars, spaced in time as they are in the sky.
for (const v of [0, 0.382, 0.5, 0.618, 1]) cue(87.2 + 4.6 * v, "star", (dir) => [rung(v, dir)], 0.6);
// Every spoke is .382 of a turn on from the last. Taken round the five notes,
// that never plays the same one twice running. The stars go in to it.
for (let j = 1; j < 13; j++) cue(91.8 + j / 2.4, "star", () => [pitch(10 + floor(((j * MINOR) % 1) * 5))], 0.5 - 0.02 * j);
cue(END - 2.6, "leaf", (dir) => (dir > 0 ? [0, 3, 5, 7, 8] : [-1, 2, 4, 5, 7, 8]).map(pitch), 0.26);
CUES.sort((a, b) => a.t - b.t);

// And everything that lasts, at any second. At the end the chord breathes.
export function levels(t, dir, rest = 0) {
  const storm = gale(t),
    market = hill(10.4, 14, 64, 67.4, t),
    dawn = hill(1.4, 6, 7.4, 10.8, t),
    dusk = hill(66.4, 70.5, 80, 87, t),
    // The seeds let go.
    breath = hill(6.7, 8, 8.6, 10.8, t),
    // The water goes still, and just before the turn so does everything else.
    calm = hill(26.6, 29.4, 40.8, 41.8, t),
    held = hill(36, 37.2, 40.7, 41.5, t),
    lost = 1 - 0.92 * hole(t),
    won = (LEAVES.filter((s) => t > s).length / LEAVES.length) * (1 - step(56, 64, t)),
    trade = TRADES.find((_, i) => t >= PLANTED[i] && t < PULLED[i]),
    burn = trade ? clamp((trade.entry - close(t)) / trade.risk) : 0;
  // Price and the crowd are one note until one of them goes without the other.
  const above = hill(22.9, 23.4, 25, 26.2, t),
    below = hill(37.1, 37.7, 40.9, 41.9, t),
    middle = dir > 0 ? 2 : 5,
    price = t < 30 ? step(23, 24.4, t) : 2 * step(41, 41.7, t) - step(37.1, 39, t),
    crowd = t < 30 ? -step(23, 24.4, t) : step(37.1, 39, t);
  return {
    calm: (1 - 0.5 * calm) * (1 - 0.7 * held),
    rough: swell(t) ** 1.2,
    wind: 0.1 + 0.9 * storm + 0.55 * breath,
    gust: 410 + 900 * storm + 480 * breath,
    rain: step(0.4, 0.95, storm),
    fuse: burn && 0.2 + 0.8 * burn,
    burn,
    drone: market * lost * (0.6 + 0.4 * storm) * (1 - 0.75 * held),
    pad: 0.9 * dawn + market * lost * (0.22 * (1 - calm) + 0.6 * won + 0.2 * storm) + 0.5 * dusk + (0.22 + 0.4 * rest) * step(96, 102, t),
    bright: max(0.75 * dawn, 0.2 + 0.7 * won, 0.3 * dusk, 0.35 * rest),
    split: max(0.55 * above, below),
    low: (dir > 0 ? [-5, -2, 0] : [-6, -3, -1]).map(pitch),
    chord: (dir > 0 ? [2, 3, 5] : [0, 2, 4]).map(pitch),
    voices: [pitch(middle + dir * price), pitch(middle + dir * crowd)],
  };
}
// Paused, there is only the water.
export const WAITING = { calm: 0.7, wind: 0.08, gust: 380 };
