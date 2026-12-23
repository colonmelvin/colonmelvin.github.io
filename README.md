# Between Sessions

Colon Melvin’s personal site, published at [colonmelvin.com](https://colonmelvin.com). One trading day, told by a sunflower, in eleven scenes you can play or scroll through.

## The idea

Nothing on the page is decoration. One head of 2,584 seeds plays every part.

- **One turn.** Each seed sits 137.5° from the last. That angle is .382 of a full turn, the same ratio traders use to measure a pullback, so the retracement ladder bends into a circle and plants the flower.
- **One move.** The session goes 89 ticks, back 34, then 89 more: 144 in all, every one a Fibonacci number. Redrawing that up, back, up stroke inside itself six times makes the mountains.
- **One breath.** At night the seeds open into a guide for six breathing and grounding practices.

The session is drawn, not recorded. It copies the anatomy of real initiative days and contains no market data.

## Local development

Use Node 24 or later. `npm ci`, then `npm run dev`. For a production preview, `npm run build` and `npm run preview`.

`npm run build && npm test` runs every check. The browser tests need `npx playwright install chromium` once.

## Where to edit

- `index.html` and `src/style.css`: the words, layout and controls.
- `src/story.js`: the timeline. One number, `s`, is the section plus how far through it; every colour, position and camera move is a track over `s`.
- `src/session.js`: the bars, the trades inside them and the profile.
- `src/seeds.js`: where each seed is at any moment.
- `src/terrain.js`: the stroke that repeats into mountains.
- `src/stage.js`: the WebGL sky, ranges and seeds. `src/ink.js`: the lines drawn over them.
- `src/play.js`: “Play the day”, which scrolls at reading speed until you take over.
- `src/practices.js` and `src/audio.js`: the six practices and the opt-in sound.

## Accessibility

The story is ordinary HTML and reads without WebGL. With reduced motion, each scene holds still and fades to the next, and the day never plays itself.

## Publishing

Vite builds to `out/`. A push to `master` runs the GitHub Pages workflow. Keep `public/CNAME` intact. To roll back, revert the commit and push.
