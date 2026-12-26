// Builds the static GitHub Pages SPA of the NMP3 React app into dist-pages/.
import { spawnSync, execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const outDir = join(root, "dist-pages");
const BASE = "/nmp3-site/";

const vite = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["vite", "build", "--config", "vite.pages.config.ts"],
  { stdio: "inherit", cwd: root },
);
if (vite.status !== 0) {
  console.error("vite build failed");
  process.exit(vite.status ?? 1);
}

for (const required of ["index.html", "favicon.svg", "heart-file.bin", "space.wasm", "research/files.json"]) {
  if (!existsSync(join(outDir, required))) {
    console.error(`missing ${required} in dist-pages/`);
    process.exit(1);
  }
}

// GitHub Pages SPA fallback: remember the requested path + query + hash,
// then load the app shell, which restores the URL before React mounts.
const notFound = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>NMP3 — Open research for all humanity</title>
    <script>
      (function () {
        var l = window.location;
        var target = l.pathname + l.search + l.hash;
        try {
          sessionStorage.setItem("nmp3-site-spa-redirect", target);
        } catch (e) {}
        l.replace("${BASE}");
      })();
    </script>
  </head>
  <body></body>
</html>
`;

// Prerendered SPA shells: dist-pages/<route>/index.html is a copy of the app
// shell, so GitHub Pages answers /nmp3-site/<route> with HTTP 200 instead of
// the 404.html fallback. Unknown paths still go through 404.html.
const routes = [...readFileSync(join(root, "src/routeTree.gen.ts"), "utf8").matchAll(/^\s+path: '\/([^']+)',$/gm)].map((m) => m[1]);
if (routes.length === 0) {
  console.error("no routes found in src/routeTree.gen.ts");
  process.exit(1);
}
const shellHtml = readFileSync(join(outDir, "index.html"));
for (const route of routes) {
  mkdirSync(join(outDir, route), { recursive: true });
  writeFileSync(join(outDir, route, "index.html"), shellHtml);
}
console.log("route shells:", routes.join(", "));

writeFileSync(join(outDir, "404.html"), notFound);
writeFileSync(join(outDir, ".nojekyll"), "");

let commit = process.env.GITHUB_SHA || "";
if (!commit) {
  try {
    commit = execSync("git rev-parse HEAD", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    commit = "unknown";
  }
}

const status = {
  site_name: "NMP3 Live",
  title: "NMP3 — Noise, Map, Plane",
  repository: "https://github.com/galion-studio/nmp3-site",
  url: "https://galion-studio.github.io/nmp3-site/",
  status: "online",
  mode: "react-1to1",
  commit,
  run_number: process.env.GITHUB_RUN_NUMBER || "local",
  trigger: process.env.GITHUB_EVENT_NAME || "local",
  updated_at_utc: new Date().toISOString(),
};
writeFileSync(join(outDir, "status.json"), JSON.stringify(status, null, 2) + "\n");
console.log("dist-pages ready:", JSON.stringify(status));
