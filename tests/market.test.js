import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { snapshot, closes } from "../src/market.js";

test("the profile covers 70% of prints around its busiest price and is reversible", () => {
  const atOpen = snapshot(0);
  let volume = 0;
  for (let t = 0; t <= 32; t += 0.25) {
    const { bins, a, h, poc, peak, last } = snapshot(t);
    const total = bins.reduce((v, b) => v + b, 0);
    assert.ok(total >= volume);
    assert.equal(bins[poc], peak);
    assert.ok(a <= poc && poc <= h);
    assert.ok(bins.slice(a, h + 1).reduce((v, b) => v + b, 0) >= total * 0.7);
    assert.ok(last.lo <= last.close && last.hi >= last.close);
    volume = total;
  }
  assert.equal(snapshot(32).last.close, closes.at(-1));
  assert.deepEqual(atOpen, snapshot(0));
});
test("the Pages artifact includes the custom domain, local fonts, forest and sound", async () => {
  assert.equal((await readFile("out/CNAME", "utf8")).trim(), "colonmelvin.com");
  for (const asset of [
    "index.html",
    "images/forest.jpg",
    "fonts/newsreader-latin-400-italic.woff2",
    "fonts/ibm-plex-mono-latin-500-normal.woff2",
    "audio/ambient.mp3",
    "audio/start-bell.mp3",
    "audio/bell.mp3",
  ]) {
    assert.ok((await readFile("out/" + asset)).length);
  }
});
