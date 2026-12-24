import test from "node:test";
import assert from "node:assert/strict";
import { bars, prints, profile, printed, overlap, forming, study, value, later, volume, crowd, path, SEEDS, LEG, MARK, RANGE, ZONES, TRADES, CELL } from "../src/session.js";
import { GOLDEN, MAJOR, MINOR, PHI, TAU } from "../src/math.js";
import { climb, country, ranges, skyline } from "../src/terrain.js";
import { LADDER } from "../src/ink.js";
import { AWAY, END, LEAVES, LENGTH, PLANTED, PULLED, STRIKES, close, film, layout, octave, printing, swell } from "../src/film.js";
import { CUES, levels } from "../src/score.js";

const screens = [[1440, 900], [1920, 1080], [390, 844], [768, 1024], [844, 390]];
const low = (a, b) => Math.min(...bars.slice(a, b).map((x) => x.low)),
  high = (a, b) => Math.max(...bars.slice(a, b).map((x) => x.high));

test("the climb is 89 up, 34 back, 89 up, and the first 89 is 55, 21 and 55", () => {
  assert.deepEqual([LEG.spring - LEG.low, LEG.spring - LEG.rest, LEG.high - LEG.rest], [55, 21, 55]);
  assert.deepEqual([LEG.high - LEG.low, LEG.high - LEG.pullback, LEG.top - LEG.pullback, LEG.top - LEG.low], [89, 34, 89, 144]);
  // And price goes to those ticks, no further.
  assert.equal(low(0, bars.length), LEG.low);
  assert.equal(high(MARK.fail, MARK.rest), LEG.spring);
  assert.equal(low(MARK.spring + 1, MARK.first), LEG.rest);
  assert.equal(high(MARK.rest, MARK.hold), LEG.high);
  assert.equal(low(MARK.first + 1, MARK.top), LEG.pullback);
  assert.equal(high(0, bars.length), LEG.top);
});

test("every pullback, the ladder and the flower share one number", () => {
  for (const [a, b, c] of [[LEG.low, LEG.spring, LEG.rest], [LEG.low, LEG.high, LEG.pullback]]) assert.ok(Math.abs((b - c) / (b - a) - MINOR) < 0.0005);
  assert.ok(Math.abs((GOLDEN / TAU) * 360 - 137.5078) < 0.0001);
  assert.ok(Math.abs(LADDER[1] - MINOR) < 0.0001);
  assert.ok(Math.abs(LADDER[3] - MAJOR) < 0.0001);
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

test("three trades: two lose exactly what they risked, the third makes four of it", () => {
  assert.deepEqual(TRADES.map((q) => q.r), [-1, -1, 4]);
  for (const { bar, out, entry, stop, aim, paid } of TRADES) {
    const walk = path.slice(bar * 16, out * 16);
    // Filled where price really was, and out at the first touch of either end.
    assert.ok(Math.abs(path[bar * 16] - entry) <= 2, `filled at ${path[bar * 16]}, not ${entry}`);
    assert.ok(walk.every((v) => v > stop && v < aim));
    assert.ok(paid ? path[out * 16] >= aim : path[out * 16] <= stop);
  }
  const [chased, early, right] = TRADES;
  // Above the range. Then in the right zone, and stopped at the low of the day.
  assert.ok(chased.entry > RANGE.high);
  assert.ok(early.entry <= ZONES.low[1] && early.entry >= ZONES.low[0]);
  assert.ok(early.stop - LEG.low <= 2);
  // The one that works is under the low, and aims at the next zone up.
  assert.ok(right.stop < LEG.low);
  assert.equal(right.aim, ZONES.next[0]);
  assert.deepEqual(right.marks.map((b) => path[b * 16] >= right.entry), [true, true, true, true]);
});

test("initiative bars grow and stop overlapping", () => {
  const span = (a, b) => bars.slice(a, b).reduce((s, x) => s + x.high - x.low, 0) / (b - a);
  assert.ok(span(MARK.coil, MARK.dip - 1) < span(0, MARK.peek) * 0.75);
  // On real days the drive runs at 1.4 to 3.7 times the morning's bars.
  assert.ok(span(MARK.drive, MARK.spring) > span(0, MARK.peek) * 1.4);
  assert.ok(span(MARK.drive, MARK.spring) > span(MARK.coil, MARK.dip - 1) * 2);
  const shared = (a, b) => bars.slice(a, b).reduce((s, x, k) => s + overlap(bars[a + k - 1], x), 0) / (b - a);
  assert.ok(shared(MARK.drive, MARK.spring + 1) < shared(1, MARK.peek) / 2);
  assert.ok(shared(MARK.rest + 1, MARK.first + 1) < shared(1, MARK.peek) / 2);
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
  // It stays put from the first hour, and value is accepted somewhere new.
  assert.equal(new Set(study.slice(16).map((s) => s.poc)).size, 1);
  assert.ok(later.low * CELL > LEG.high);
});

test("both looks outside are stretched, come back, and leave somebody behind", () => {
  for (const [at, price, side] of [[MARK.peek, bars[MARK.peek].high, 1], [MARK.fail, bars[MARK.fail].low, -1]]) {
    const away = ((price - study[at - 1].vwap) / study[at - 1].dev) * side;
    assert.ok(away > 2.3, `${away}`);
    assert.ok(side > 0 ? price > RANGE.high : price < RANGE.low);
    assert.ok(bars[at].close > RANGE.low && bars[at].close < RANGE.high);
    assert.ok(prints.filter((p) => p.trap === (side > 0 ? 1 : 2)).length > 10);
  }
  // The second one is where the volume is, after a coil with none.
  assert.ok(volume[MARK.fail] > 2 * Math.max(...volume.slice(MARK.coil, MARK.fail - 1)));
  assert.ok(volume[MARK.fail] > 2 * volume[MARK.peek]);
});

test("the crowd does not follow price out of the range", () => {
  // The look above: price is over the morning's high and the crowd nowhere near.
  assert.ok(bars[MARK.peek].high > high(0, MARK.peek));
  assert.ok(crowd(MARK.peek + 0.6) < crowd(22.6) - 10);
  // The look below: a lower low in price, and a higher one in the crowd.
  assert.ok(bars[MARK.fail].low < bars[MARK.dip].low);
  assert.ok(crowd(MARK.fail + 0.5) > crowd(MARK.dip + 0.6) + 5);
});

test("both pullbacks hold where more than one thing agrees", () => {
  // Resting above VWAP, on the way up.
  const early = study[MARK.rest - 1].vwap;
  assert.ok(LEG.rest > early && LEG.rest - early < 6);
  // The old range high, one deviation up, and above value.
  const before = study[MARK.hold - 1];
  assert.ok(Math.abs(LEG.pullback - RANGE.high) <= 4);
  assert.ok(Math.abs(LEG.pullback - before.vwap - before.dev) < before.dev * 0.15);
  assert.ok(LEG.pullback > before.high * CELL);
  // On less and less volume.
  assert.ok(volume[MARK.hold] < volume[MARK.first + 2]);
});

test("every trade is one seed, and time taken out leaves two crowds and a neck", () => {
  assert.ok(prints.length < SEEDS);
  assert.ok(SEEDS - prints.length > 300);
  assert.equal([...profile.values()].reduce((a, b) => a + b), prints.length);
  const at = (lo, hi) => Math.max(...[...profile].filter(([r]) => r * CELL >= lo && r * CELL <= hi).map(([, n]) => n));
  assert.ok(at(72, 92) * 3 < at(-15, 25));
  assert.ok(at(72, 92) * 3 < at(100, 118));
  assert.equal(printed(0), 0);
  assert.equal(printed(999), prints.length);
});

test("the camera backs out of the same shape three times", () => {
  climb.forEach((p, i) => i && assert.ok(p.x > climb[i - 1].x));
  const height = (x) => {
    const i = Math.max(1, climb.findIndex((p) => p.x >= x)),
      a = climb[i - 1],
      b = climb[i];
    return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  };
  // At every size the climb goes up .618, back to .382, and on to the top.
  for (let size = 0; size < 4; size++)
    for (const [x, y] of [[MINOR, MAJOR], [MAJOR, MINOR], [1, 1]]) {
      const seen = height(0.5 * x * MINOR ** size) * PHI ** size;
      // The smallest is the day itself, in whole ticks.
      assert.ok(Math.abs(seen - y) < (size === 3 ? 0.02 : 1e-6), `${size}: ${seen} for ${y}`);
    }
  assert.deepEqual([AWAY[0] - 1, AWAY[0], AWAY[1], 94].map((t) => Math.round(octave(t) * 1e6) / 1e6), [0, 0, 3, 3]);
  for (const r of [...ranges, country(1), country(-1), skyline(0, 1), skyline(-0.1, 0.02)]) assert.ok(r.every((v) => v >= 0 && v < 1.3));
});

test("the sea is as rough as the bars, and calmest just before it moves", () => {
  assert.ok(swell(18) > 0.12);
  assert.ok(Math.max(...[30, 33, 36, 39].map(swell)) < 0.06);
  assert.ok(swell(45) > 0.75);
  assert.ok(swell(50) > 0.6);
  assert.equal(swell(66), 0);
});

test("the sea never flickers", () => {
  let turns = 0,
    way = 0;
  for (let t = 9; t < 60; t += 0.05) {
    const d = swell(t + 0.05) - swell(t);
    assert.ok(Math.abs(d) < 0.03, `jumps at ${t.toFixed(2)}`);
    if (Math.abs(d) > 0.0005 && Math.sign(d) !== way) {
      if (way) turns++;
      way = Math.sign(d);
    }
  }
  assert.ok(turns <= 9, `${turns} turns`);
});

test("lightning marks the breakout and the second push", () => {
  assert.equal(Math.round(printing(STRIKES[0])), MARK.drive + 1);
  assert.equal(Math.round(printing(STRIKES[1])), MARK.rest + 1);
});

test("the plants keep time with price, and stay on the screen while they matter", () => {
  TRADES.forEach((q, k) => {
    assert.ok(Math.abs(printing(PLANTED[k]) - q.bar) < 0.01);
    assert.ok(Math.abs(printing(PULLED[k]) - q.out) < 0.01);
  });
  assert.equal(LEAVES.length, 4);
  assert.equal(LEAVES[3], PULLED[2]);
  assert.ok(LEAVES.every((t, i) => !i || t > LEAVES[i - 1]));
  for (const [w, h] of screens)
    for (const dir of [1, -1]) {
      const L = layout(w, h);
      TRADES.forEach((q, k) => {
        for (const t of [PLANTED[k] + 0.6, (PLANTED[k] + PULLED[k]) / 2, PULLED[k]]) {
          const { camera: c, line, one } = film(t, L, { dir, open: 0, breath: 0.5 }),
            x = c.x + (q.x - c.bar) * c.bw,
            y = (v) => c.y - (v - c.tick) * dir * c.th;
          assert.ok(x > c.edge && x < w, `${w} ${dir} trade ${k} at ${t.toFixed(1)}: x ${x}`);
          for (const v of [q.entry, q.stop]) assert.ok(y(v) > 0 && y(v) < line + 0.03 * h, `${w} ${dir} trade ${k} at ${t.toFixed(1)}: ${v} is at ${y(v).toFixed(0)}, water at ${line.toFixed(0)}`);
          assert.ok(one.bird === 1 && one.x > 0 && one.x < w && one.y > 0 && one.y < h);
        }
      });
      // And the flower opens in the sky.
      const { camera: c, line } = film(PULLED[2] + 1, L, { dir, open: 0, breath: 0.5 }),
        y = c.y - (TRADES[2].aim - c.tick) * dir * c.th;
      assert.ok(y > 0.03 * h && y < line - 0.02 * h, `${w} ${dir}: flower at ${y.toFixed(0)}, water at ${line.toFixed(0)}`);
    }
});

test("every sound is something on the screen", () => {
  const at = (play) => CUES.filter((c) => c.play === play).map((c) => c.t);
  assert.deepEqual([at("seed"), at("snuff"), at("leaf"), at("thunder")], [PLANTED, PULLED.slice(0, 2), [...LEAVES, END - 2.6], STRIKES]);
  for (const dir of [1, -1]) {
    // Both days are played on the same five notes, and none of them is shrill.
    for (const { play, notes } of CUES)
      if (["candle", "seed", "leaf"].includes(play))
        for (const f of notes(dir)) {
          const n = Math.round(12 * Math.log2(f / 174.614));
          assert.ok([0, 2, 4, 7, 9].includes(((n % 12) + 12) % 12) && f > 140 && f < 1200, `${play} ${f}`);
        }
    for (let t = 0; t <= END; t += 0.05) {
      const now = levels(t, dir, t % 1),
        q = TRADES.find((_, k) => t >= PLANTED[k] && t < PULLED[k]);
      assert.ok(Object.values(now).flat().every((v) => Number.isFinite(v) && v >= 0), `at ${t}`);
      // The fuse burns while a trade is losing, and at no other time.
      assert.equal(now.fuse > 0, Boolean(q && close(t) < q.entry), `fuse at ${t.toFixed(2)}`);
    }
  }
});

test("the film never jumps, ends in the night the next day begins with, and stays finite on any screen", () => {
  const read = (t, L, dir, kept) => {
    const S = film(t, L, { dir, open: 0, breath: 0.5, kept });
    return {
      sky: [S.sky.uTop, S.sky.uMid, S.sky.uLow].flat(),
      place: [...S.flock.path[0], S.one.x, S.one.y, S.head.y, S.camera.x, S.camera.y, S.line].map((v) => v / L.H),
      seen: [...S.hills.map((h) => h.layer[3]), S.starry, S.stars.on, S.stars.on * S.stars.arc, S.stars.lines * S.stars.petals, S.stars.glow],
      all: [S.flock.path, S.hills.flatMap((h) => [...h.layer, ...h.view]), S.span, S.trail, S.sun.x, S.sun.y, S.sun.r, S.trades, S.chop, S.stars.bend, S.ground.tall].flat(3),
    };
  };
  for (const [w, h] of [[1440, 900], [390, 844], [844, 390]])
    for (const dir of [1, -1]) {
      const L = layout(w, h);
      let was = read(0, L, dir);
      const compare = (is, t) => {
        assert.ok(is.all.every(Number.isFinite), `at ${t}`);
        is.sky.forEach((v, i) => assert.ok(Math.abs(v - was.sky[i]) < 0.03, `sky at ${t.toFixed(2)}`));
        is.place.forEach((v, i) => assert.ok(Math.abs(v - was.place[i]) < 0.05, `place ${i} at ${t.toFixed(2)}`));
        is.seen.forEach((v, i) => assert.ok(Math.abs(v - was.seen[i]) < 0.08, `ground or stars ${i} at ${t.toFixed(2)}`));
        was = is;
      };
      for (let t = 1 / 30; t < LENGTH; t += 1 / 30) compare(read(t, L, dir), t);
      // Only the stars change after that. They were all still up a moment ago.
      was = read(LENGTH, L, dir);
      for (let t = LENGTH; t < END + 1 / 30; t += 1 / 30) compare(read(Math.min(t, END), L, dir), t);
      // The next day belongs to the other side, and starts from the same stars.
      const next = read(0, L, -dir, true);
      next.sky.forEach((v, i) => assert.ok(Math.abs(v - was.sky[i]) < 0.02));
      next.place.slice(0, 5).forEach((v, i) => assert.ok(Math.abs(v - was.place[i]) < 0.02, `place ${i} at the join`));
      next.seen.forEach((v, i) => assert.ok(Math.abs(v - was.seen[i]) < 0.02, `ground or stars ${i} at the join`));
      was = next;
      for (let t = 1 / 30; t < 12; t += 1 / 30) compare(read(t, L, -dir, true), t);
    }
});
