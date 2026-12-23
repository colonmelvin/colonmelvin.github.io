# Between Sessions

A short film without words, published at [colonmelvin.com](https://colonmelvin.com). It plays itself, takes about 1:50 and loops. Each time round, the other side of the market has control.

## What happens

One crowd of 2,584 plays every part: stars, birds, trades, seeds.

| Seconds | On screen | For traders |
| --- | --- | --- |
| 0–7 | Stars come down as birds | |
| 7–23 | Birds land as trades, trades close into candles, and finished trades cross to the profile | Balance: responsive trade at both edges, two deviations from VWAP, around one point of control |
| 23–29 | The water goes still | A coil: bars shrink and volume dries up |
| 29–34 | A look outside the range, and embers under it | **First inflection.** A failed auction on heavy volume, 2.8 deviations out. Late sellers are trapped |
| 34–37 | Lightning, high seas | They have to buy. Initiative: wide bars that stop overlapping |
| 37–44 | A lull, and five lines of light | **Second inflection.** The pullback holds above value, where .382, the old range high and one deviation agree |
| 44–53 | A second bolt, then both trades side by side | Risk in red, reward ruled off in multiples of it: about 8 to 1, twice |
| 53–66 | The profile tips over and becomes two hills | Value accepted higher, the point of control moves, a double distribution |
| 67–81 | A line bends into a circle and fills with seeds | .382 of a turn is 137.5°, the sunflower’s angle |
| 81–92 | The camera backs away three times from the same shape | Every timeframe is the same climb |
| 92–108 | The climb is a mountain at dusk, then night | |

The sea is not decoration either: wave height follows the size of the last few bars, and the tide follows price.

The session is drawn, not recorded, and contains no market data. Its anatomy copies real days when a break failed. The path is drawn; everything on the chart is then calculated from its trades: candles, VWAP, deviations, value area and point of control. Pale is up, dark or blue is down, and red only ever means risk. On a sell day it is all mirrored.

## Controls

They fade until you move. Pause, sound (off until asked for) and six breathing practices. Also: space to pause, arrows to step five seconds, scroll to wind the day by hand, and the pointer scatters the birds. 

To go straight to the practices, open `/breathe`, or one of them with `#sigh`, `#box`, `#body`, `#stop`, `#grounding` or `#meditation`. During the film, press B, or click the sun or the moon.

`?t=60` opens at a given second and `?side=sell` gives sellers the first day.

## Local development

Use Node 24 or later. `npm ci`, then `npm run dev`. `npm run build && npm test` runs every check. The browser tests need `npx playwright install chromium` once.

## Where to edit

- `src/film.js`: the timeline, in seconds. Every colour, position and camera move is a track over time.
- `src/session.js`: the price path, and everything calculated from it: candles, volume, VWAP, deviations, value and the two turns.
- `src/crowd.js`: where each of the 2,584 is at any moment.
- `src/stage.js`: the WebGL sky, ranges, water and crowd. `src/ink.js`: the chart’s lines and zones, the risk and reward boxes, lightning, the circle and the climb.
- `src/terrain.js`: the stroke that repeats into mountains.
- `src/practices.js` and `src/audio.js`: the practices and the sound.

## Accessibility

A description of the film is on the page for screen readers. With reduced motion it becomes a slow set of stills. Without WebGL there is one picture, and the practices still work.

## Publishing

Vite builds to `out/`. A push to `master` runs the GitHub Pages workflow. Keep `public/CNAME` intact. To roll back, revert the commit and push.
