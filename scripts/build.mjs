import { cpSync, mkdirSync, rmSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "site");
const dist = join(root, "dist");

function gitCommit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync("git rev-parse HEAD", { cwd: root, encoding: "utf8" }).trim();
  } catch {
    return "local";
  }
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(site, dist, { recursive: true });
copyFileSync(join(dist, "index.html"), join(dist, "404.html"));
writeFileSync(join(dist, ".nojekyll"), "");

const status = {
  site_name: "NMP3 Live",
  title: "NMP3 — Noise, Map, Plane",
  repository: "https://github.com/galion-studio/nmp3-site",
  url: "https://galion-studio.github.io/nmp3-site/",
  status: "online",
  commit: gitCommit(),
  run_number: process.env.GITHUB_RUN_NUMBER || "local",
  trigger: process.env.GITHUB_EVENT_NAME || "local",
  updated_at_utc: new Date().toISOString(),
};

writeFileSync(join(dist, "status.json"), JSON.stringify(status, null, 2) + "\n");

for (const name of ["index.html", "styles.css", "app.js", "404.html", ".nojekyll", "status.json"]) {
  if (!existsSync(join(dist, name))) {
    console.error("missing " + name);
    process.exit(1);
  }
}

console.log("built dist/");
console.log(JSON.stringify(status, null, 2));
