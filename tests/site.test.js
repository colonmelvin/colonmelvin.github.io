import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { preview } from "vite";
import { chromium } from "playwright";
let browser, server;
before(async () => {
  server = await preview({ build: { outDir: "out" }, preview: { host: "127.0.0.1", port: 0 } });
  browser = await chromium.launch({ args: ["--mute-audio"] });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function visit(t, options) {
  const p = await browser.newPage(options),
    errors = [],
    audio = [];
  t.after(async () => {
    await p.close();
    assert.deepEqual(errors, []);
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
    if (r.url().endsWith(".mp3")) audio.push(r.url());
  });
  p.setDefaultTimeout(7000);
  await p.goto(server.resolvedUrls.local[0]);
  await p.waitForSelector(".play svg");
  await p.evaluate(() => document.fonts.ready);
  assert.equal(await p.locator("#woods canvas").count(), 8);
  assert.equal(await p.locator("main header button").count(), 1);
  const sound = await p.locator("main .audio").boundingBox();
  assert.ok(sound.x > p.viewportSize().width / 2);
  assert.equal(await p.locator("main .audio").getAttribute("aria-pressed"), "false");
  assert.equal(audio.length, 0);
  assert.ok(await p.evaluate(() => document.querySelector("#photo").naturalWidth > 0));
  return { p, audio };
}

test("day, night, sound opt-in, keyboard entry and return to the same moment", async (t) => {
  const { p, audio } = await visit(t, { viewport: { width: 1440, height: 900 } });
  await p.waitForFunction(() => Number(document.querySelector("input").value) > 0);
  await p.click(".play");
  await p.keyboard.press("End");
  await p.waitForSelector("main.dark");
  await p.keyboard.press("ArrowLeft");
  await p.waitForFunction(() => document.querySelector("input").value === "969");
  const old = await p.locator("input").inputValue();
  await p.click("main .audio");
  await p.locator("#enter").focus();
  await p.keyboard.press("Enter");
  await p.click(".choice:first-child");
  await p.getByRole("heading", { name: "Inhale" }).waitFor();
  await p.click("#hold");
  await p.getByRole("heading", { name: "Paused" }).waitFor();
  await p.click("#hold");
  await p.click("#end");
  await p.click(".choice:last-child");
  await p.locator("#round").filter({ hasText: "Box breathing" }).waitFor();
  await p.click("dialog .audio");
  await p.keyboard.press("Escape");
  await p.locator("dialog").waitFor({ state: "hidden" });
  assert.equal(await p.locator("input").inputValue(), old);
  assert.equal(await p.evaluate(() => document.activeElement.id), "enter");
  assert.equal(new Set(audio).size, 3);
  await p.keyboard.press("End");
  await p.getByRole("button", { name: "Replay" }).click();
  await p.waitForSelector("main:not(.dark)");
});
test("reduced motion, touch navigation and the four extra practices", async (t) => {
  const { p } = await visit(t, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  assert.equal(await p.locator("input").inputValue(), "0");
  await p.tap("#visitor");
  await p.click("#more");
  await p.click("[data-start=timer]");
  assert.equal(await p.locator(".presets button").count(), 5);
  await p.click('[data-minutes="3"]');
  await p
    .locator("#words h1")
    .filter({ hasText: /^\d:\d\d$/ })
    .waitFor();
  await p.click("#hold");
  await p.click("#end");
  await p.click("[data-start=body]");
  await p.getByRole("heading", { name: "Face" }).waitFor();
  await p.click("#end");
  for (const [id, count] of [
    ["stop", 4],
    ["senses", 5],
  ]) {
    await p.click("[data-start=" + id + "]");
    await p.click("#forward");
    await p.click("#previous");
    for (let i = 1; i < count; i++) await p.click("#forward");
    assert.equal(
      await p
        .locator("#forward")
        .innerText()
        .then((s) => s.toLowerCase()),
      "finish",
    );
    await p.click("#forward");
    await p.getByRole("heading", { name: "Rest" }).waitFor();
    await p.click("#more");
  }
  await p.click("#back");
  await p.click("dialog .return");
  await p.locator("dialog").waitFor({ state: "hidden" });
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
});
