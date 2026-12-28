# Architecture

NMP3 Live is a static, always-on GitHub Pages site for the locked NMP3 specification **NMP3 — Noise, Map, Plane**. The repository has no package manager, no bundler, and no runtime server. Source lives in `site/`. `node scripts/build.mjs` copies that source into `dist/` and writes publish metadata. GitHub Actions deploys `dist/` to Pages.

Public site: [https://galion-studio.github.io/nmp3-site/](https://galion-studio.github.io/nmp3-site/)

Repository: [https://github.com/galion-studio/nmp3-site](https://github.com/galion-studio/nmp3-site)

## Always-on hosting

The site is published on public GitHub Pages at `https://galion-studio.github.io/nmp3-site/`. Pages serves the static files produced by the publish workflow. Visitors load `index.html`, `styles.css`, `app.js`, and `status.json` from that origin.

The build is zero-dependency. `scripts/build.mjs` uses only Node.js built-ins (`fs`, `path`, `child_process`, `url`). There is no `package.json`. Local output is written to `dist/`, which is gitignored.

Source files:

| Path | Role |
| --- | --- |
| `site/index.html` | Page structure, locked specification tables, Live Seal Check UI |
| `site/styles.css` | Presentation |
| `site/app.js` | Client-side status load and on-demand seal check |
| `scripts/build.mjs` | Static copy plus `status.json`, `404.html`, and `.nojekyll` |
| `.github/workflows/deploy.yml` | Build and Pages deploy |

The HTML `<title>` is `NMP3 Live — Noise, Map, Plane`. The visible subtitle is `NMP3 — Noise, Map, Plane`.

## Self-updating and self-publishing pipeline

The workflow **Self-Update & Publish NMP3 Live** (`.github/workflows/deploy.yml`) is the only publish path. It runs on:

- every push to `main`
- a schedule every 6 hours (`cron: '0 */6 * * *'`)
- manual start (`workflow_dispatch`)

Workflow permissions are `contents: read`, `pages: write`, and `id-token: write`. Concurrent Pages runs share the group `pages` with `cancel-in-progress: false`.

Jobs:

1. **build** on `ubuntu-latest`: `actions/checkout@v4`, `actions/setup-node@v4` with Node 22, `node scripts/build.mjs`, `actions/configure-pages@v5`, then `actions/upload-pages-artifact@v3` with path `dist`.
2. **deploy** on `ubuntu-latest`: GitHub environment `github-pages`, `actions/deploy-pages@v4`. The environment URL is the Pages deployment URL.

`scripts/build.mjs` does the following:

1. Removes and recreates `dist/`.
2. Copies `site/` into `dist/`.
3. Copies `dist/index.html` to `dist/404.html`.
4. Writes an empty `dist/.nojekyll` so GitHub Pages does not run Jekyll.
5. Writes `dist/status.json`.
6. Fails with exit code 1 if any of `index.html`, `styles.css`, `app.js`, `404.html`, `.nojekyll`, or `status.json` is missing. On success it prints `built dist/` and the status JSON.

Commit identity for `status.json` is `GITHUB_SHA` when set, otherwise `git rev-parse HEAD`, otherwise the string `local`.

## `status.json` contract and live status rendering

Each build writes `dist/status.json` as pretty-printed JSON with a trailing newline. Fields:

| Field | Source |
| --- | --- |
| `site_name` | `"NMP3 Live"` |
| `title` | `"NMP3 — Noise, Map, Plane"` |
| `repository` | `"https://github.com/galion-studio/nmp3-site"` |
| `url` | `"https://galion-studio.github.io/nmp3-site/"` |
| `status` | `"online"` |
| `commit` | GitHub SHA, local HEAD, or `"local"` |
| `run_number` | `GITHUB_RUN_NUMBER`, or `"local"` |
| `trigger` | `GITHUB_EVENT_NAME`, or `"local"` |
| `updated_at_utc` | `new Date().toISOString()` at build time |

On `DOMContentLoaded`, `site/app.js` calls `loadStatus()`. That function fetches `./status.json` with `{ cache: "no-store" }` and writes these fields into the Live publish metadata panel:

| JSON field | Element |
| --- | --- |
| `status` | `#meta-status` |
| `commit` | `#meta-commit` |
| `updated_at_utc` | `#meta-updated` |
| `run_number` | `#meta-run` |
| `trigger` | `#meta-trigger` |
| `url` | `#meta-url` |

If the fetch fails or the response is not OK, every one of those fields is set to `unavailable`. Empty values render as `—`. The header badge **Always On · Self-Updated & Self-Published** is static markup; the live values come from `status.json`.

## Locked NMP3 invariants

The page presents these values as static specification. The client does not recompute them on load.

### Title

The locked title string is `NMP3 — Noise, Map, Plane`. It appears in the page subtitle, in `status.json` as `title`, and in the build script.

### Geometry

One cell is a chain (`+1`), not a stack.

| Quantity | Value |
| --- | --- |
| Radius | `7` |
| Cells per slice | `169` |
| Cells across 3 sheets | `507` (`u = −1, 0, 1`) |
| u-links | `338` |

### Witness and package ceilings

Measured on Bitcoin Core `/Satoshi:31.0.0/` regtest, 2026-12-21, not broadcast.

| Quantity | Value |
| --- | --- |
| Witness ceiling accepted | `397,333` bytes |
| Witness ceiling rejected | `397,334` bytes |
| Package ceiling | `2,097,152` bytes (2 MiB) |
| Chunks | 32 chunks of 65,536 bytes |
| Header | 84-byte header |
| Parity | PAR1 XOR + PAR2 GF(2^8) |
| Witness transactions | 6 witness transactions = 5 × 397,333 + 110,487 |

### Four buffers

| Buffer | Size | Layout |
| --- | --- | --- |
| `CEL1` | 744 bytes | 24 + 18×40 |
| `FLD1` | 16,240 bytes | 16 + 507×32 |
| `ROOF` | 20,308 bytes | 28 + 507×40 |
| `LAD1` | 37,932 bytes | 44 + 1,184×32 |

### Seal parameters

Pipeline shown on the page: gzip → AES-256-GCM (PBKDF2 SHA-256, 1,000 iterations, passphrase `galion-heart-open`) → NMPK catalog.

| Parameter | Value |
| --- | --- |
| Magic | `SEAL` |
| Version | `1` |
| `SEAL_HEAD` | 40 bytes (4 magic + 4 version + 4 raw length + 16 salt + 12 IV) |
| `GCM_TAG` | 16 bytes |
| `MAP_BYTES` | 20,308 |
| `SEAL_LINE` | 64 |
| `SEAL_REPEATS` | 491,520 |
| `SEAL_BYTES` | 31,457,280 (`20,308 × 1,549 + 188`) |
| `DENSE_BYTES` | 262,144 |
| `REFUSED_BYTES` | 3,145,728 |

`site/app.js` uses the same live-check constants: `SEAL_HEAD = 40`, `GCM_TAG = 16`, `MAP_BYTES = 20308`, passphrase `galion-heart-open`, and `ITERATIONS = 1000`. Header integers are little-endian.

### On-demand WebCrypto seal check

The Live Seal Check runs only when **Run Live Seal Check** is pressed. Page load calls `loadStatus()` and attaches a click listener. It does not call `runSealCheck()`.

The sample is one ROOF-sized payload of 20,308 bytes, not the 31,457,280-byte repeated file. The check requires `CompressionStream`, `DecompressionStream`, and `crypto.subtle`. It gzip-compresses the sample, derives an AES-256-GCM key with PBKDF2-SHA-256 (1,000 iterations), encrypts with a random 16-byte salt and 12-byte IV, writes a 40-byte `SEAL` header, then decrypts, gunzips, and compares the round-trip. Results show `SEAL_HEAD`, `GCM_TAG`, compressed size, sealed total, raw sample size, and round-trip `verified` or `failed`.
