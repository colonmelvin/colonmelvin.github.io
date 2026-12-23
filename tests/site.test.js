import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { preview } from "vite";
import { chromium } from "playwright";
let browser, server;
before(async () => {
  server = await preview({ build: { outDir: process.env.OUT || "out" }, preview: { host: "127.0.0.1", port: 0 } });
  browser = await chromium.launch({ args: ["--mute-audio"] });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function visit(t, options, prepare) {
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
  await p.goto(server.resolvedUrls.local[0]);
  await p.evaluate(() => document.fonts.ready);
  return { p, audio };
}
const go = (p, id, part = 0) =>
  p.evaluate(([id, part]) => {
    const e = document.getElementById(id);
    scrollTo(0, e.offsetTop + part * e.offsetHeight);
  }, [id, part]);
const ink = (p, colour) => p.waitForFunction((c) => document.documentElement.style.getPropertyValue("--ink") === c, colour);

const noWebGL = () => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    return kind === "webgl2" ? null : get.call(this, kind, ...rest);
  };
};
const desktop = { viewport: { width: 1280, height: 800 } };
test("page", { concurrency: true }, async (t) => {
  await Promise.all([
    t.test("the day runs from morning to storm to night, and both sides can win", async (t) => {
      const { p, audio } = await visit(t, desktop);
      assert.equal(await p.locator("main section h1, main section h2").count(), 11);
      assert.equal(await p.locator("html.live").count(), 1);
      await go(p, "initiative", 0.3);
      await ink(p, "#fff2cb");
      await p.getByText("Sellers", { exact: true }).click();
      await p.getByText("Sellers hit every bid").waitFor();
      assert.equal(await p.getByText("Buyers take every offer").isVisible(), false);
      await go(p, "measure", 0.2);
      await ink(p, "#2a1006");
      await p.getByText("Down 89 ticks").waitFor();
      await go(p, "again", 0.6);
      await p.locator("#strokes").filter({ hasText: "1458" }).waitFor();
      assert.equal(audio.length, 0);
    }),
    t.test("the day plays itself, and hands over when you scroll", async (t) => {
      const { p } = await visit(t, desktop);
      const y = () => p.evaluate(() => scrollY),
        past = (id) => p.waitForFunction((id) => scrollY > document.getElementById(id).offsetTop, id);
      await p.getByRole("link", { name: "Play the day" }).click();
      await past("rule");
      await p.getByRole("button", { name: "Pause" }).waitFor();
      await p.mouse.move(900, 500);
      await p.mouse.wheel(0, 40);
      const play = p.getByRole("button", { name: "Play", exact: true });
      await play.waitFor();
      await p.waitForTimeout(400);
      const rest = await y();
      await p.waitForTimeout(500);
      assert.equal(await y(), rest);
      // The dial is where a visitor can think the page is over. It has its own way on.
      await go(p, "rule", 0.52);
      await p.getByRole("link", { name: "Open the market" }).click();
      await past("balance");
      // Choosing a side does not interrupt; the header button does.
      await p.keyboard.press("Escape");
      await go(p, "initiative", 0.2);
      await play.click();
      await p.getByText("Sellers", { exact: true }).click();
      await p.getByRole("button", { name: "Pause" }).click();
      await play.waitFor();
    }),
    t.test("the dial leaves the golden angle and comes home", async (t) => {
      const { p } = await visit(t, desktop);
      await go(p, "rule", 0.2);
      await p.locator("#angle").focus();
      for (let i = 0; i < 6; i++) await p.keyboard.press("ArrowLeft");
      await p.locator("#turn").filter({ hasText: "137.45°" }).waitFor();
      await p.locator("#verdict").filter({ hasText: "falls into arms" }).waitFor();
      for (let i = 0; i < 6; i++) await p.keyboard.press("ArrowRight");
      await p.locator("#verdict").filter({ hasText: "No gaps" }).waitFor();
    }),
    t.test("breathing: sound is opt-in, pause holds, Escape returns to the button", async (t) => {
      const { p, audio } = await visit(t, desktop);
      await p.getByRole("link", { name: "Breathe" }).click();
      const start = p.getByRole("button", { name: "Guided sigh" });
      await start.click();
      await p.getByRole("heading", { name: "Inhale" }).waitFor();
      await p.click("#hold");
      await p.getByRole("heading", { name: "Paused" }).waitFor();
      await p.click("#hold");
      await p.getByRole("heading", { name: "Sip in" }).waitFor();
      assert.equal(audio.length, 0);
      await p.click("#practice .sound");
      await p.locator("#practice .sound").filter({ hasText: "Sound on" }).waitFor();
      await p.keyboard.press("Escape");
      await p.locator("#practice").waitFor({ state: "hidden" });
      assert.equal(await p.evaluate(() => document.activeElement.dataset.start), "sigh");
      await p.waitForFunction(() => performance.getEntriesByType("resource").filter((r) => r.name.endsWith(".mp3")).length === 3);
    }),
    t.test("all six practices run on a phone, with reduced motion", async (t) => {
      const { p } = await visit(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
      await go(p, "night");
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
    t.test("the story still reads without WebGL", async (t) => {
      const { p } = await visit(t, desktop, noWebGL);
      assert.equal(await p.locator("html.live").count(), 0);
      // Pale words need the night behind them; without it they turn dark.
      for (const id of ["open", "initiative", "view", "night"])
        assert.equal(await p.evaluate((id) => getComputedStyle(document.getElementById(id)).color, id), "rgb(8, 40, 43)");
      await go(p, "night");
      await p.getByRole("button", { name: "Box breathing" }).click();
      await p.getByRole("heading", { name: "Inhale" }).waitFor();
    }),
    ...[[320, 568], [390, 844], [768, 1024], [844, 390], [1024, 768], [1920, 1080]].map(([width, height]) =>
      t.test(`words fit at ${width} by ${height}`, async (t) => {
        const { p } = await visit(t, { viewport: { width, height }, reducedMotion: "reduce" }, noWebGL); // layout only
        const spill = await p.evaluate(() => {
          const bad = [];
          if (document.documentElement.scrollWidth > innerWidth) bad.push("page is wider than the screen");
          for (const el of document.querySelectorAll("header > *")) if (el.getBoundingClientRect().right > innerWidth - 12) bad.push(`${el.className || el.id} runs off the header`);
          for (const box of document.querySelectorAll(".words")) {
            const id = box.parentElement.id;
            if (id !== "night" && box.scrollHeight > box.clientHeight + 1) bad.push(`${id} is ${box.scrollHeight - box.clientHeight}px too tall`);
            for (const el of box.children) if (el.getBoundingClientRect().right > innerWidth) bad.push(`${id} runs off the side`);
            // Content that is centred or bottom-aligned overflows upward, under the header.
            const first = box.firstElementChild.getBoundingClientRect().top - box.getBoundingClientRect().top;
            if (first < 56) bad.push(`${id} starts ${Math.round(first)}px from the top`);
          }
          return bad;
        });
        assert.deepEqual(spill, []);
      }),
    ),
  ]);
});
