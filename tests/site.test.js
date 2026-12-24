import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { preview } from "vite";
import { chromium } from "playwright";
let browser, server;
before(async () => {
  server = await preview({ build: { outDir: process.env.OUT || "out" }, preview: { host: "127.0.0.1", port: 0 } });
  // Without a GPU, headless Chrome can lose WebGL a moment after the page starts.
  // Asking for the software renderer outright keeps it.
  browser = await chromium.launch({ args: ["--mute-audio", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function visit(t, options, prepare, query = "") {
  const context = await browser.newContext(options),
    p = await context.newPage(),
    errors = [],
    audio = [];
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
    if (r.url().endsWith(".mp3")) audio.push(r.url());
  });
  p.setDefaultTimeout(9000);
  if (prepare) await p.addInitScript(prepare);
  await p.goto(server.resolvedUrls.local[0] + query);
  await p.evaluate(() => document.fonts.ready);
  return { p, audio };
}
const noWebGL = () => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    return kind === "webgl2" ? null : get.call(this, kind, ...rest);
  };
};
const desktop = { viewport: { width: 1280, height: 800 } };
const second = (p) => p.evaluate(() => +document.documentElement.dataset.second);
const reaches = (p, t) => p.waitForFunction((t) => +document.documentElement.dataset.second >= t, t);
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

// One at a time: without a GPU, films playing side by side starve each other.
test("page", { concurrency: 1 }, async (t) => {
  await Promise.all([
    t.test("plays by itself, without words, a name or a scrollbar", async (t) => {
      const { p, audio } = await visit(t, desktop);
      await reaches(p, 2);
      assert.equal(await p.locator("html.live").count(), 1);
      // Whatever is on the page to read is for screen readers only.
      const words = await p.evaluate(() =>
        [...document.querySelectorAll("body *")].filter((e) => e.checkVisibility() && !e.closest(".unseen") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => e.textContent.trim()),
      );
      assert.deepEqual(words, []);
      assert.doesNotMatch(await p.content(), /Colon Melvin/i);
      assert.equal(await p.evaluate(() => document.documentElement.scrollHeight > innerHeight), false);
      assert.equal(audio.length, 0);
    }),
    t.test("the film ends at night, and play starts the next day with the other side in control", async (t) => {
      const { p } = await visit(t, desktop, null, "?t=103"),
        at = (side, from, to) => p.waitForFunction(([side, from, to]) => {
          const { side: is, second } = document.documentElement.dataset;
          return is === side && +second >= from && +second <= to;
        }, [side, from, to]);
      const play = p.getByRole("button", { name: "Play the next day" });
      await play.waitFor();
      await p.waitForTimeout(1500);
      await at("buy", 104, 104);
      await play.click();
      await at("sell", 0, 5);
      await p.getByRole("button", { name: "Pause" }).waitFor();
      // Wound back, it is the night before, and its flower starts the day again.
      for (let i = 0; i < 2; i++) await p.keyboard.press("ArrowLeft");
      await at("buy", 90, 103);
      for (let i = 0; i < 3; i++) await p.keyboard.press("ArrowRight");
      await play.waitFor();
      assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("#controls")).opacity), "1");
      await p.mouse.click(600, 300);
      await at("sell", 0, 5);
    }),
    t.test("can be paused, stepped and wound by hand", async (t) => {
      const { p } = await visit(t, desktop, null, "?t=40");
      await p.getByRole("button", { name: "Pause" }).click();
      const at = await second(p);
      await p.waitForTimeout(1300);
      assert.equal(await second(p), at);
      await p.mouse.move(600, 400);
      for (let i = 0; i < 6; i++) await p.mouse.wheel(0, 120);
      await reaches(p, at + 5);
      await p.keyboard.press("ArrowLeft");
      await p.keyboard.press("ArrowLeft");
      await p.waitForFunction((at) => +document.documentElement.dataset.second <= at + 1, at);
      await p.evaluate(() => document.activeElement.blur());
      await p.keyboard.press("Space");
      await p.getByRole("button", { name: "Pause" }).waitFor();
    }),
    t.test("breathing: sound is opt-in, pause holds, Escape steps back out", async (t) => {
      const { p, audio } = await visit(t, desktop, null, "?t=20");
      await p.getByRole("button", { name: "Breathing practices" }).click();
      await p.getByRole("button", { name: "Guided sigh" }).click();
      await p.getByRole("heading", { name: "Inhale" }).waitFor();
      await p.click("#hold");
      await p.getByRole("heading", { name: "Paused" }).waitFor();
      await p.click("#hold");
      await p.getByRole("heading", { name: "Sip in" }).waitFor();
      assert.equal(audio.length, 0);
      await p.click("#practice .sound");
      await p.locator("#practice .sound").filter({ hasText: "Sound on" }).waitFor();
      await p.keyboard.press("Escape");
      await p.getByRole("button", { name: "Box breathing" }).waitFor();
      await p.keyboard.press("Escape");
      await p.locator("#practice").waitFor({ state: "hidden" });
      assert.equal(await p.evaluate(() => document.activeElement.id), "breathe");
      // The film waited where it was.
      assert.ok((await second(p)) < 24);
      await p.waitForFunction(() => performance.getEntriesByType("resource").filter((r) => r.name.endsWith(".mp3")).length === 3);
    }),
    t.test("the practices have their own address, a key, and a door in the sky", async (t) => {
      const { p } = await visit(t, desktop, null, "breathe/");
      const menu = p.getByRole("button", { name: "Box breathing" }),
        shut = () => p.locator("#practice").waitFor({ state: "hidden" });
      await menu.waitFor();
      assert.equal(new URL(p.url()).hash, "#breathe");
      assert.equal(await second(p), 0); // the film has not started without them
      await p.keyboard.press("Escape");
      await shut();
      assert.equal(new URL(p.url()).hash, "");
      await p.keyboard.press("b");
      await menu.waitFor();
      await p.keyboard.press("b");
      await shut();
      await p.evaluate(() => (location.hash = "box"));
      await p.getByRole("heading", { name: "Inhale" }).waitFor();
      await p.goto(server.resolvedUrls.local[0] + "?t=85.4");
      await p.waitForFunction(() => +document.documentElement.dataset.second >= 85);
      await p.mouse.click(300, 200);
      assert.equal(await p.isVisible("#practice"), false);
      await p.mouse.click(1280 * 0.74, 800 * 0.2);
      await menu.waitFor();
    }),
    t.test("all six practices run on a phone, with reduced motion", async (t) => {
      const { p } = await visit(t, { ...phone, reducedMotion: "reduce" });
      await p.tap("#breathe");
      for (const id of ["box", "body"]) {
        await p.tap(`[data-start=${id}]`);
        await p.locator("#cue").filter({ hasText: /\w/ }).waitFor();
        await p.tap("#end");
      }
      for (const [id, n] of [["stop", 4], ["senses", 5]]) {
        await p.tap(`[data-start=${id}]`);
        for (let i = 0; i < n; i++) await p.tap("#next");
        await p.getByRole("heading", { name: "Rest" }).waitFor();
        await p.tap("#another");
      }
      await p.tap("[data-start=timer]");
      await p.tap('[data-minutes="3"]');
      await p.locator("#cue").filter({ hasText: /^[23]:\d\d$/ }).waitFor();
      await p.tap("#practice .leave");
      await p.tap("[data-start=sigh]");
      await p.getByRole("heading", { name: "Inhale" }).waitFor();
    }),
    t.test("reduced motion holds each picture still and changes it slowly", async (t) => {
      const { p } = await visit(t, { ...desktop, reducedMotion: "reduce" });
      await reaches(p, 6);
      await p.waitForTimeout(1500);
      assert.equal(await second(p), 6);
      await p.keyboard.press("ArrowRight");
      await reaches(p, 19);
    }),
    t.test("without WebGL there is still a picture and the practices", async (t) => {
      const { p } = await visit(t, desktop, noWebGL);
      assert.equal(await p.locator("html.live").count(), 0);
      assert.match(await p.evaluate(() => getComputedStyle(document.getElementById("scene")).backgroundImage), /between-sessions\.jpg/);
      await p.click("#breathe");
      await p.getByRole("button", { name: "Box breathing" }).click();
      await p.getByRole("heading", { name: "Inhale" }).waitFor();
    }),
    ...[[320, 568], [390, 844], [768, 1024], [844, 390], [1920, 1080]].map(([width, height]) =>
      t.test(`everything fits at ${width} by ${height}`, async (t) => {
        const { p } = await visit(t, { viewport: { width, height }, reducedMotion: "reduce" }, noWebGL); // layout only
        const spill = (within) =>
          p.evaluate((within) => [...document.querySelectorAll(within)].filter((e) => e.checkVisibility()).filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight; }).map((e) => e.outerHTML.slice(0, 60)), within);
        assert.deepEqual(await spill("#controls button"), []);
        await p.click("#breathe");
        assert.deepEqual(await spill("#practice button"), []);
        await p.click("[data-start=stop]");
        assert.deepEqual(await spill("#practice button, .guide > *"), []);
      }),
    ),
  ]);
});
