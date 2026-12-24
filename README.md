# Between Sessions

A short film without words, published at [colonmelvin.com](https://colonmelvin.com). It plays itself, takes about a minute and a half and loops. Each time round, the other side of the market has control.

One bird is gold. It plants three seeds in one day. Two of them fail, and the third pays for both.

## What happens

One crowd of 2,584 seeds plays every part: flower, flock, trades, land, stars.

| Seconds | On screen | For traders |
| --- | --- | --- |
| 0–9 | Stars gather into a sunflower at dawn, and its seeds leave as birds | |
| 10–22 | Dropped seeds land as trades, trades close into candles, and finished trades cross to the profile | Balance: responsive trade at both edges, two deviations from VWAP, around one point of control |
| 22–27 | The gold bird plants above the range. The root burns to its tip | **−1R, chased.** A look above that fails, and the crowd was never up there with it |
| 27–30 | The water goes still | A coil: bars shrink and volume dries up |
| 30–37 | It plants again at the bottom edge. That root burns too | **−1R, too early.** The right place, stopped a tick or two from the low of the day |
| 37–40 | Two strokes part: price goes one way, the flock the other | A new low in price and not in internals. A failed auction on heavy volume, late sellers trapped |
| 40–52 | A third seed, lightning, high seas, a leaf for every R, and a flower | **+4R.** Initiative, a .382 pullback that holds above VWAP, then the target. Nothing was moved |
| 52–66 | The day runs without it | The old range high holds from above at .382 of the whole push, and value moves up |
| 66–73 | The profile tips over and becomes two hills at sunset | A double distribution |
| 73–82 | The camera backs away three times from the same shape | Every timeframe is the same climb |
| 82–94 | Night. Five stars, spaced like the ladder, bend into a circle | .382 of a turn is 137.5°, the sunflower’s angle |

How to read a plant: the seed goes in at the entry, the tip of the root is the stop, and the bud is the target. The ember is where price is, and the charred part is the worst it has been. Neither end ever moves.

The rest is not decoration either. The flock flies on the price scale and is the crowd: with price, or not. Waves are as high as the last few bars were tall, and the tide follows price. The hills are the day’s own volume profile, and the lights on them are where it traded most.

The session is drawn, not recorded, and contains no market data. Its anatomy copies real days when a break failed. The path is drawn; everything on the chart is then calculated from its trades: candles, VWAP, deviations, value area and point of control. Pale is up, dark or blue is down, and red only ever means risk. On a sell day it is all mirrored.

## Controls

They fade until you move. Pause, sound (off until asked for) and six breathing practices. Also: space to pause, arrows to step five seconds, scroll to wind the day by hand, and the pointer scatters the birds. 

To go straight to the practices, open `/breathe`, or one of them with `#sigh`, `#box`, `#body`, `#stop`, `#grounding` or `#meditation`. During the film, press B, or click the sun or the moon.

`?t=60` opens at a given second and `?side=sell` gives sellers the first day.

## Local development

Use Node 24 or later. `npm ci`, then `npm run dev`. `npm run build && npm test` runs every check. The browser tests need `npx playwright install chromium` once.

## Where to edit

- `src/film.js`: the timeline, in seconds. Every colour, position and camera move is a track over time.
- `src/session.js`: the price path and the three trades, and everything calculated from the path: candles, volume, VWAP, deviations, value and where the crowd leans.
- `src/crowd.js`: where each of the 2,584 is at any moment, and the flock.
- `src/stage.js`: the WebGL sky, ranges, water and crowd. `src/ink.js`: the chart’s lines and zones, the plants, the gold bird, lightning, the ladders and the stars.
- `src/terrain.js`: the stroke that repeats into a mountain, and the hills a day leaves behind.
- `src/practices.js` and `src/audio.js`: the practices and the sound.

## Accessibility

A description of the film is on the page for screen readers. With reduced motion it becomes a slow set of stills. Without WebGL there is one picture, and the practices still work.

## Publishing

Vite builds to `out/`. A push to `master` runs the GitHub Pages workflow. Keep `public/CNAME` intact. To roll back, revert the commit and push.
