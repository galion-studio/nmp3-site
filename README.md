# NMP3 Live

**NMP3 Live** — the exact 1:1 NMP3 React app (Noise, Map, Plane), published as a static single-page app.

Always-on site: [https://galion-studio.github.io/nmp3-site/](https://galion-studio.github.io/nmp3-site/)

Repository: [https://github.com/galion-studio/nmp3-site](https://github.com/galion-studio/nmp3-site)

Source app: [https://github.com/galion-studio/nmp3](https://github.com/galion-studio/nmp3) (`main`). The app source (`src/routes/*`, `src/components/*`, `src/lib/*`, `src/styles.css`, `public/*`) is copied unchanged.

## GitHub Pages build

```bash
npm ci
npm run build:pages
```

`npm run build:pages` runs `scripts/build-pages.mjs`, which builds the client-only SPA with `vite.pages.config.ts` (React + Tailwind + the committed `src/routeTree.gen.ts`, no SSR server) with `base: "/nmp3-site/"` and writes `dist-pages/`:

- `index.html` — the app shell, with the head from `src/routes/__root.tsx`
- `<route>/index.html` — the same shell for each app route, so deep links answer HTTP 200
- `404.html` — SPA fallback for unknown paths (stores path + query + hash, returns to `/nmp3-site/`)
- `.nojekyll`, `status.json` (build metadata, `mode: "react-1to1"`)
- all `public/` assets

Pages-only files: `index.html`, `vite.pages.config.ts`, `scripts/build-pages.mjs`, `src/pages-main.tsx`, `src/pages-root.tsx` (SPA root without `<html>`/`<head>`/`<body>`), and `src/pages-base-shim.ts` (prefixes root-relative asset paths and plain links with `/nmp3-site/`).

## Always on, self-updated, self-published

The workflow **Self-Update & Publish NMP3 Live** (`.github/workflows/deploy.yml`) runs `npm ci` and `npm run build:pages`, then publishes `dist-pages/` to GitHub Pages. It runs on every push to `main`, on a schedule every 6 hours (`cron: '0 */6 * * *'`), and when started manually with `workflow_dispatch`.

## License

MIT License, Copyright 2026 Galion Labs.
