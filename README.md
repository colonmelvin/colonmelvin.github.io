# Between Sessions

Colon Melvin’s personal site, published at [colonmelvin.com](https://colonmelvin.com). A single illustrated trading session moves from balance through a breakout to night. The chart uses synthetic prints. The sunflower opens a forest with six practices. Sound is opt-in.

## Local development

Use Node 24 and npm. Run `npm ci` and `npm run dev`. For a production preview run `npm run build` followed by `npm run preview`.

Run `npx playwright install chromium` once, then `npm run build && npm test` for market, deployment asset, and browser checks. The Pages workflow runs the market and asset checks without a browser.

## Where to edit

- `index.html` and `src/site.css` define layout and accessible controls.
- `src/main.js` drives the shared timeline, palettes, gestures and keyboard input.
- `src/market.js` derives candles, the profile and the value area from the same simulated prints.
- `src/landscape.js`, `src/wildlife.js` and `src/sunflower.js` draw the scene. Shared drawing and math helpers live in `src/tools.js`.
- `src/practices.js` controls both breathing rhythms, the meditation timer, STOP, grounding and body scan.
- `src/audio.js` loads the three local recordings on demand and shapes wind using Web Audio.
- `public/` contains the custom domain file, image, sound, monogram and the two self-hosted fonts with licenses.

## Publishing

The Vite build produces static files in `out/`. A push to `master` runs the existing GitHub Pages workflow. Keep `public/CNAME` intact. To roll back a release, revert its commit and push the revert through the same workflow.
