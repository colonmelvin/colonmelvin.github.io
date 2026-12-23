import test from "node:test";
import assert from "node:assert/strict";
import { bars, prints, profile, printed, overlap, SEEDS, LEG, MARK } from "../src/session.js";
import { GOLDEN, MINOR, TAU } from "../src/math.js";
import { climb, peak, ranges } from "../src/terrain.js";
import { LENGTH, STRIKES, film, layout, octave, printing, swell } from "../src/film.js";

test("the move is 89 up, 34 back, 89 up, and 144 in all", () => {
  assert.equal(LEG.high - LEG.low, 89);
  assert.equal(LEG.high - LEG.pullback, 34);
  assert.equal(LEG.top - LEG.pullback, 89);
  assert.equal(LEG.top - LEG.low, 144);
  assert.equal(Math.min(...bars.map((b) => b.low)), LEG.low);
  assert.equal(Math.max(...bars.slice(0, MARK.second).map((b) => b.high)), LEG.high);
  assert.equal(Math.min(...bars.slice(MARK.first + 1).map((b) => b.low)), LEG.pullback);
  assert.equal(Math.max(...bars.map((b) => b.high)), LEG.top);
});

test("the pullback and the flower share one number", () => {
  const pullback = (LEG.high - LEG.pullback) / (LEG.high - LEG.low);
  assert.ok(Math.abs(pullback - MINOR) < 0.0005);
  assert.ok(Math.abs((GOLDEN / TAU) * 360 - 137.5078) < 0.0001);
});

test("spirals at the rim of the head number 89 and 144", () => {
  const at = (j) => [Math.sqrt(j + 0.5) * Math.sin(j * GOLDEN), Math.sqrt(j + 0.5) * Math.cos(j * GOLDEN)];
  const p = Array.from({ length: SEEDS }, (_, j) => at(j));
  const steps = new Map();
  for (let i = Math.floor(SEEDS * 0.82); i < SEEDS * 0.92; i += 3) {
    const near = p
      .map((q, j) => [Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), Math.abs(i - j)])
      .sort((a, b) => a[0] - b[0])
      .slice(1, 5);
    for (const [, k] of near) steps.set(k, (steps.get(k) || 0) + 1);
  }
  assert.deepEqual([...steps.keys()].sort((a, b) => a - b), [89, 144]);
});

test("initiative bars grow and stop overlapping", () => {
  const span = (a, b) => bars.slice(a, b).reduce((s, x) => s + x.high - x.low, 0) / (b - a);
  assert.ok(span(MARK.coil, MARK.fail) < span(0, MARK.coil) * 0.75);
  assert.ok(span(MARK.drive, MARK.drive + 3) > span(MARK.coil, MARK.fail) * 3);
  const shared = (a, b) => bars.slice(a, b).reduce((s, x, k) => s + overlap(bars[a + k - 1], x), 0) / (b - a);
  assert.ok(shared(MARK.drive, MARK.first + 1) < shared(1, MARK.fail) / 3);
});

test("every trade is one seed, and time taken out leaves two crowds and a neck", () => {
  assert.ok(prints.length < SEEDS);
  assert.ok(SEEDS - prints.length > 300);
  assert.equal([...profile.values()].reduce((a, b) => a + b), prints.length);
  const at = (lo, hi) => Math.max(...[...profile].filter(([r]) => r * 1.5 >= lo && r * 1.5 <= hi).map(([, n]) => n));
  assert.ok(at(72, 92) * 4 < at(-15, 15));
  assert.ok(at(72, 92) * 3 < at(100, 118));
  assert.equal(printed(0), 0);
  assert.equal(printed(999), prints.length);
});

test("the camera backs out of the same shape three times", () => {
  // The first push of the climb is the whole climb: .382 as long, .618 as high.
  const half = climb.filter((p) => p.x <= 0.5 + 1e-9),
    small = climb.filter((p) => p.x <= 0.5 * MINOR + 1e-9);
  assert.equal(half.length, 3 ** 7 + 1);
  assert.equal(small.length, 3 ** 6 + 1);
  small.forEach((p, i) => {
    assert.ok(Math.abs(p.x / MINOR - half[i * 3].x) < 1e-6);
    assert.ok(Math.abs(p.y / (1 / 1.618033988749895) - half[i * 3].y) < 1e-6);
  });
  assert.deepEqual([80, 84, 90.6, 100].map((t) => Math.round(octave(t) * 1e6) / 1e6), [0, 0, 3, 3]);
  for (const r of [...ranges, peak]) assert.ok(r.every(Number.isFinite));
});

test("the sea is as rough as the bars, and calmest just before it moves", () => {
  assert.ok(swell(28.5) < 0.1);
  assert.ok(swell(18) > swell(28.5) * 1.5);
  assert.ok(swell(36) > 0.75);
  assert.ok(swell(48) > 0.6);
  assert.equal(swell(66), 0);
});

test("the sea never flickers", () => {
  let turns = 0,
    way = 0;
  for (let t = 6; t < 30; t += 0.05) {
    const d = swell(t + 0.05) - swell(t);
    assert.ok(Math.abs(d) < 0.03, `jumps at ${t.toFixed(2)}`);
    if (Math.abs(d) > 0.0005 && Math.sign(d) !== way) {
      if (way) turns++;
      way = Math.sign(d);
    }
  }
  assert.ok(turns <= 8, `${turns} turns`);
});

test("lightning marks the breakout and the second push", () => {
  assert.equal(Math.round(printing(STRIKES[0])), MARK.drive);
  assert.equal(Math.round(printing(STRIKES[1])), MARK.second);
});

test("the film never jumps, ends where it begins, and stays finite on any screen", () => {
  const read = (t, L, dir) => {
    const S = film(t, L, { dir, open: 0, breath: 0.5 });
    return { sky: [S.sky.uTop, S.sky.uMid, S.sky.uLow].flat(), place: [S.flock[0], S.flock[1], S.camera.x, S.camera.y, S.line].map((v) => v / L.H), all: [S.flock, S.hills.flatMap((h) => [...h.layer, ...h.view]), S.sun.x, S.sun.y, S.sun.r, S.trades, S.plant, S.chop].flat() };
  };
  for (const [w, h] of [[1440, 900], [390, 844], [844, 390]])
    for (const dir of [1, -1]) {
      const L = layout(w, h);
      let was = read(0, L, dir);
      for (let t = 1 / 30; t < LENGTH; t += 1 / 30) {
        const is = read(t, L, dir);
        assert.ok(is.all.every(Number.isFinite), `at ${t}`);
        is.sky.forEach((v, i) => assert.ok(Math.abs(v - was.sky[i]) < 0.03, `sky at ${t.toFixed(2)}`));
        is.place.forEach((v, i) => assert.ok(Math.abs(v - was.place[i]) < 0.03, `place ${i} at ${t.toFixed(2)}`));
        was = is;
      }
      const first = read(0, L, dir);
      first.sky.forEach((v, i) => assert.ok(Math.abs(v - was.sky[i]) < 0.02));
      first.place.slice(0, 2).forEach((v, i) => assert.ok(Math.abs(v - was.place[i]) < 0.02));
    }
});
