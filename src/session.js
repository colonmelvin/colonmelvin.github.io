import { round, abs, max, min, hash, random } from "./math.js";
// One drawn session, in ticks from the middle of the morning range. It keeps the
// anatomy of a real initiative day: a range that tightens, a failed look
// outside it, bars that jump to several times their size and stop overlapping,
// a shallow pullback, a second push of the same length, then balance again.
//
// The move is 89 ticks, back 34, then 89 more: 144 in all. Those are
// Fibonacci numbers, so the pullback is .382 and each push is .618 of the whole.
export const SEEDS = 2584;
export const LEG = { low: -21, high: 68, pullback: 34, top: 123 };
// `drive` is the bar that leaves the range; `first` ends the first push.
export const MARK = { coil: 38, fail: 50, drive: 53, first: 57, hold: 62, second: 64, top: 69 };

const closes = [
  // balance
  2, 6, 11, 14, 10, 12, 7, 1, -4, -9, -13, -10, -12, -6, 0, 5, 3, 9, 13, 15, 10, 6, 8, 2, -3, -8,
  -11, -7, -9, -3, 3, 8, 12, 9, 10, 4, -1, -5,
  // the swings shrink
  -2, 3, 6, 4, 1, -2, -3, 0, 3, 2, -1, -2,
  // one look below, nobody there
  -13, -1, 5,
  // initiative
  24, 45, 56, 63, 66,
  // pullback
  58, 52, 55, 45, 39, 44,
  // the second push
  60, 82, 97, 105, 113, 119,
  // balance again
  115, 109, 104, 101, 106, 111, 114, 117, 112, 107, 103, 99, 104, 108, 112, 115, 111, 106, 103, 107,
  110, 113, 109, 106, 108, 111, 109, 107, 109, 108,
];
export const inPush = (i) => (i >= 53 && i <= 57) || (i >= 64 && i <= 69);
export const bars = closes.map((close, i) => {
  const open = i ? closes[i - 1] : 0;
  const r = random(i * 217 + 51);
  const reach = inPush(i) ? 1.4 : i >= 38 && i < 50 ? 2.2 : i >= 58 && i < 64 ? 2.6 : 4.6;
  let low = min(open, close) - round(0.4 + r() * reach);
  let high = max(open, close) + round(0.4 + r() * reach);
  if (i === 50) low = LEG.low;
  else low = max(low, i < 53 ? -18 : -20);
  if (i < 53) high = min(high, 18);
  if (i === 57) high = LEG.high;
  else if (i < 64) high = min(high, LEG.high - 1);
  if (i === 62) low = LEG.pullback;
  else if (i > 57) low = max(low, LEG.pullback + 1);
  if (i === 69) high = LEG.top;
  else high = min(high, LEG.top - 1);
  return { open, close, low, high, up: close >= open };
});

// Every candle is a stack of trades: three across for the body, one for the wick.
export const CELL = 1.5;
export const prints = [];
bars.forEach((b, bar) => {
  const lo = min(b.open, b.close),
    hi = max(b.open, b.close);
  const rows = [];
  for (let t = lo - CELL / 2; t > b.low; t -= CELL) rows.unshift([t, 0]);
  const n = max(1, round((hi - lo) / CELL));
  for (let k = 0; k < n; k++) {
    const t = lo + ((k + 0.5) * max(hi - lo, CELL)) / n;
    rows.push([t, -1], [t, 0], [t, 1]);
  }
  for (let t = max(hi, lo + CELL) + CELL / 2; t < b.high; t += CELL) rows.push([t, 0]);
  if (!b.up) rows.reverse();
  b.first = prints.length;
  // Who was in a hurry on each trade. Balance is an argument, a push is not, and
  // sellers who hit the failed low find somebody there taking all of it.
  const lean = inPush(bar) ? 1 : bar > 57 && bar < 64 ? 0.72 : 0.84;
  for (const [tick, col] of rows) {
    const taken = bar === 50 && tick < -15;
    prints.push({ bar, tick, col, up: b.up, buy: taken || hash(prints.length * 7 + 3) < lean === b.up });
  }
  b.last = prints.length;
});

// The profile is the same trades with time taken out: count them by price.
const rows = new Map();
for (const p of prints) {
  p.row = round(p.tick / CELL);
  p.rank = rows.get(p.row) || 0;
  rows.set(p.row, p.rank + 1);
}
export const profile = rows;
export const widest = max(...rows.values());

// Trades completed by a fractional bar position.
export function printed(at) {
  if (at <= 0) return 0;
  const i = min(bars.length - 1, Math.floor(at));
  if (at >= bars.length) return prints.length;
  return bars[i].first + (bars[i].last - bars[i].first) * (at - i);
}
export const overlap = (a, b) => max(0, min(a.high, b.high) - max(a.low, b.low)) / max(1, abs(b.high - b.low));
