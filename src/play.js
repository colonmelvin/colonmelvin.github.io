// Plays the day: scrolls the page at reading speed until the reader takes over.
import { abs, clamp, exp, min, mix } from "./math.js";

// Each scene holds while its words can be read, then moves on.
export function plan(scenes, vh) {
  const stops = scenes.slice(0, -1).map(({ top, high, words }, i) => {
    const room = high - vh;
    return { from: top, to: top + room, speed: room / Math.max(i ? 1.5 + words / 3.8 : 1.2, room / vh / 0.5) };
  });
  return { stops, travel: vh / 2.4, end: scenes.at(-1).top };
}
export function speed({ stops, travel, end }, y) {
  const here = stops.find((k) => y >= k.from && y < k.to);
  return min(here ? here.speed : travel, (end - y) * 1.6 + 12);
}

const KEYS = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Escape"];

export function initPlay(survey, changed) {
  let on = false,
    at = 0,
    v = 0,
    last = 0,
    began = 0;
  const settling = () => performance.now() - began < 900; // a trackpad is still coasting

  function frame(t) {
    if (!on) return;
    const route = survey(),
      dt = clamp((t - last) / 1000, 0, 0.3); // keeps time on a slow screen
    last = t;
    if (abs(scrollY - at) > 3) {
      if (!settling()) return stop(); // somebody else moved the page
      at = scrollY;
    }
    v = mix(v, speed(route, at), 1 - exp(-dt * 3));
    at = min(at + v * dt, route.end);
    scrollTo({ top: at, behavior: "instant" });
    if (at >= route.end - 0.5) return stop();
    requestAnimationFrame(frame);
  }
  function start() {
    if (on) return;
    on = true;
    at = scrollY;
    v = 0;
    last = began = performance.now();
    changed(on);
    requestAnimationFrame(frame);
  }
  function stop() {
    if (!on) return;
    on = false;
    changed(on);
  }
  const yours = (e) => !e.target.closest?.("[data-keep]");
  addEventListener("wheel", () => settling() || stop(), { passive: true });
  addEventListener("pointerdown", (e) => yours(e) && stop());
  addEventListener("keydown", (e) => KEYS.includes(e.key) && yours(e) && stop());
  return { start, toggle: () => (on ? stop() : start()) };
}
