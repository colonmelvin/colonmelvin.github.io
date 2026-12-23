import test from "node:test";
import assert from "node:assert/strict";
import { bars, prints, profile, printed, overlap, forming, study, value, later, volume, SEEDS, LEG, MARK, RANGE, TURNS, CELL } from "../src/session.js";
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
  // On real days the drive runs at 1.4 to 3.7 times the morning's bars.
  assert.ok(span(MARK.drive, MARK.drive + 3) > span(0, MARK.coil) * 1.5);
  assert.ok(span(MARK.drive, MARK.drive + 3) > span(MARK.coil, MARK.fail) * 2);
  const shared = (a, b) => bars.slice(a, b).reduce((s, x, k) => s + overlap(bars[a + k - 1], x), 0) / (b - a);
  assert.ok(shared(MARK.drive, MARK.first + 1) < shared(1, MARK.fail) / 2);
});

test("every candle is a real one, and closes where the next one starts", () => {
  bars.forEach((b, i) => {
    assert.ok(b.low <= Math.min(b.open, b.close) && b.high >= Math.max(b.open, b.close));
    for (const p of prints.slice(b.first, b.last)) assert.ok(p.bar === i && p.tick >= b.low && p.tick <= b.high);
    if (i) assert.equal(b.open, bars[i - 1].close);
    // While it is open it only ever grows.
    let was = forming(i);
    for (let k = 1; k < 16; k++) {
      const is = forming(i + k / 16);
      assert.ok(is.high >= was.high && is.low <= was.low && is.open === b.open);
      was = is;
    }
  });
});

test("VWAP, its deviations, value and the point of control come from the trades", () => {
  for (const bar of [10, 40, 68, 90, bars.length - 1]) {
    const done = prints.filter((p) => p.bar <= bar),
      mean = done.reduce((s, p) => s + p.tick, 0) / done.length,
      dev = Math.sqrt(done.reduce((s, p) => s + (p.tick - mean) ** 2, 0) / done.length);
    assert.ok(Math.abs(study[bar].vwap - mean) < 1e-6);
    assert.ok(Math.abs(study[bar].dev - dev) < 1e-6);
    const v = value(0, bar + 1),
      inside = done.filter((p) => p.row >= v.low && p.row <= v.high).length / done.length;
    assert.ok(v.poc >= v.low && v.poc <= v.high);
    assert.ok(inside >= 0.7 && inside < 0.82, `${inside}`);
  }
  // The point of control is the longest row on the screen, all day.
  const count = new Map();
  let i = 0;
  study.forEach((s, bar) => {
    for (; i < bars[bar].last; i++) count.set(prints[i].row, (count.get(prints[i].row) || 0) + 1);
    assert.equal(count.get(s.poc), Math.max(...count.values()));
  });
  // It stays put from the first hour until value is accepted somewhere new.
  assert.equal(new Set(study.slice(20, 120).map((s) => s.poc)).size, 1);
  assert.ok(later.low * CELL > LEG.high);
  assert.equal(study.at(-1).poc, later.poc);
});

test("the look outside is stretched, loud, and fails", () => {
  const at = MARK.fail,
    away = (bars[at].low - study[at - 1].vwap) / study[at - 1].dev;
  assert.ok(away < -2, `${away}`);
  assert.ok(bars[at].low < RANGE.low);
  assert.ok(volume[at] > 2 * Math.max(...volume.slice(MARK.coil, at - 1)));
  assert.ok(bars[MARK.drive].close > RANGE.low + 8);
  assert.ok(prints.filter((p) => p.trapped).length > 30);
});

test("the pullback holds above value, where three things agree", () => {
  const low = bars[MARK.hold].low,
    before = study[MARK.hold - 1];
  assert.equal(low, LEG.pullback); // .382 of the push
  assert.ok(Math.abs(low - RANGE.high) <= 4); // the old range high
  assert.ok(Math.abs(low - before.vwap - before.dev) < before.dev * 0.15); // one deviation up
  assert.ok(low > before.high * CELL); // and above value
  // On less and less volume.
  assert.ok(volume[MARK.hold] < volume[MARK.first + 2]);
});

test("both turns risk a little to make a lot, and neither is ever wrong by a tick", () => {
  const reach = [LEG.high, LEG.top];
  TURNS.forEach(({ bar, entry, stop, until }, i) => {
    const after = bars.slice(Math.ceil(bar), Math.ceil(until));
    assert.ok(Math.min(...after.map((b) => b.low)) > stop);
    assert.ok(bars[Math.floor(bar)].low <= entry && bars[Math.floor(bar)].high >= entry);
    assert.ok((reach[i] - entry) / (entry - stop) >= 8);
  });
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
