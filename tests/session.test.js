import { plan, speed } from "../src/play.js";
import test from "node:test";
import assert from "node:assert/strict";
import { bars, prints, profile, printed, overlap, SEEDS, LEG, MARK } from "../src/session.js";
import { GOLDEN, MINOR, TAU } from "../src/math.js";
import { child, ranges, sample, LEVELS } from "../src/terrain.js";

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

test("the mountain is the same stroke, six rounds deep", () => {
  child.forEach((round, k) => assert.equal(round.length - 1, 2 * 3 ** k));
  assert.equal(child.length, LEVELS + 1);
  const [, a, b, top] = child[1];
  assert.ok(Math.abs(a.y - 0.618) < 0.001 && Math.abs(b.y - 0.382) < 0.001 && top.y === 1);
  for (const r of [...ranges, sample(child.at(-1))]) assert.ok(r.every(Number.isFinite));
});

test("the day plays through in about two minutes, with time to read each scene", () => {
  const vh = 800,
    high = [1.5, 2.3, 2, 1.9, 3, 2.1, 1.9, 3, 2.9, 1.8, 1],
    words = [9, 45, 34, 38, 40, 40, 38, 44, 62, 26, 20];
  let top = 0;
  const scenes = high.map((h, i) => ({ top: (top += i ? high[i - 1] * vh : 0), high: h * vh, words: words[i] })),
    route = plan(scenes, vh),
    held = scenes.map(() => 0);
  let y = 0,
    seconds = 0;
  for (; y < route.end - 0.5 && seconds < 300; seconds += 1 / 60) {
    const i = scenes.findIndex((k) => y >= k.top && y < k.top + k.high - vh);
    if (i >= 0) held[i] += 1 / 60;
    y += speed(route, y) / 60;
  }
  assert.ok(seconds > 80 && seconds < 150, `${seconds.toFixed(0)} seconds`);
  for (let i = 1; i < 10; i++) assert.ok(words[i] / held[i] < 4, `scene ${i}: ${(words[i] / held[i]).toFixed(1)} words a second`);
});
