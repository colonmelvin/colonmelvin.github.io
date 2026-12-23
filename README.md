# Between Sessions

A short film without words, published at [colonmelvin.com](https://colonmelvin.com). It plays itself, takes about 1:50 and loops. Each time round, the other side of the market has control.

## What happens

One crowd of 2,584 plays every part: stars, birds, trades, seeds.

| Seconds | On screen | For traders |
| --- | --- | --- |
| 0–7 | Stars come down as birds | |
| 7–25 | Birds land as trades over a low swell | Balance: rotations, tails at both edges |
| 25–33 | The water goes still, then one look outside | A coil, then a failed auction |
| 33–37 | Lightning, high seas | Initiative: bars several times larger that stop overlapping |
| 37–44 | A lull, and five lines of light | A pullback that holds .382 |
| 44–50 | A second bolt | The second push, equal to the first |
| 50–66 | Trades stack, tip over and become two hills | New balance, then a double-distribution profile |
| 67–81 | A line bends into a circle and fills with seeds | .382 of a turn is 137.5°, the sunflower’s angle |
| 81–92 | The camera backs away three times from the same shape | Every timeframe is the same climb |
| 92–108 | The climb is a mountain at dusk, then night | |

The sea is not decoration either: wave height follows the size of the last few bars, and the tide follows price.

The session is drawn, not recorded. It copies the anatomy of real initiative days and contains no market data.

## Controls

They fade until you move. Pause, sound (off until asked for) and six breathing practices. Also: space to pause, arrows to step five seconds, scroll to wind the day by hand, and the pointer scatters the birds. 

To go straight to the practices, open `/breathe`, or one of them with `#sigh`, `#box`, `#body`, `#stop`, `#grounding` or `#meditation`. During the film, press B, or click the sun or the moon.

`?t=60` opens at a given second and `?side=sell` gives sellers the first day.

## Local development

Use Node 24 or later. `npm ci`, then `npm run dev`. `npm run build && npm test` runs every check. The browser tests need `npx playwright install chromium` once.

## Where to edit

- `src/film.js`: the timeline, in seconds. Every colour, position and camera move is a track over time.
- `src/session.js`: the bars, the trades inside them and the profile.
- `src/crowd.js`: where each of the 2,584 is at any moment.
- `src/stage.js`: the WebGL sky, ranges, water and crowd. `src/ink.js`: lightning, the lines of light, the circle and the climb.
- `src/terrain.js`: the stroke that repeats into mountains.
- `src/practices.js` and `src/audio.js`: the practices and the sound.

## Accessibility

A description of the film is on the page for screen readers. With reduced motion it becomes a slow set of stills. Without WebGL there is one picture, and the practices still work.

## Publishing

Vite builds to `out/`. A push to `master` runs the GitHub Pages workflow. Keep `public/CNAME` intact. To roll back, revert the commit and push.
