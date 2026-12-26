# NMP3 Live

**NMP3 Live** — NMP3 — Noise, Map, Plane.

Always-on site: [https://galion-studio.github.io/nmp3-site/](https://galion-studio.github.io/nmp3-site/)

Repository: [https://github.com/galion-studio/nmp3-site](https://github.com/galion-studio/nmp3-site)

This repository publishes a static site with no external build dependencies. The page shows verified NMP3 specifications and a Live Seal Check that runs only when the button is pressed.

## Always on, self-updated, self-published

The workflow **Self-Update & Publish NMP3 Live** (`.github/workflows/deploy.yml`) builds `site/` with `node scripts/build.mjs` and publishes `dist/` to GitHub Pages.

It runs:

- on every push to `main`
- on a schedule every 6 hours (`cron: '0 */6 * * *'`)
- when started manually with `workflow_dispatch`

Each publish writes `status.json` with the commit SHA, the UTC build timestamp, the workflow run number, and the trigger. The page reads that file and shows it under the badge **Always On · Self-Updated & Self-Published**.

## Local build

```bash
node scripts/build.mjs
```

Output is written to `dist/`, including `index.html`, `404.html`, `.nojekyll`, and `status.json`.

## License

MIT License, Copyright 2026 Galion Labs.
