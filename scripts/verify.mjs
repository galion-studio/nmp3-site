import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

const REQUIRED_FILES = [
  { name: "index.html", requireNonEmpty: true },
  { name: "404.html", requireNonEmpty: true },
  // GitHub Pages marker written by build.mjs as an empty file.
  { name: ".nojekyll", requireNonEmpty: false },
  { name: "status.json", requireNonEmpty: true },
];

const EXPECTED_STATUS = {
  site_name: "NMP3 Live",
  title: "NMP3 — Noise, Map, Plane",
  status: "online",
  url: "https://galion-studio.github.io/nmp3-site/",
  repository: "https://github.com/galion-studio/nmp3-site",
};

const LOCKED_CONSTANTS = [
  "397,333",
  "2,097,152",
  "20,308",
  "31,457,280",
  "507",
  "169",
  "338",
];

const LOCKED_TITLE = "NMP3 — Noise, Map, Plane";

const failures = [];
const passed = [];

function pass(message) {
  passed.push(message);
  console.log("PASS  " + message);
}

function fail(message) {
  failures.push(message);
  console.log("FAIL  " + message);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function isValidHttpUrl(value) {
  if (!isNonEmptyString(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname !== "";
  } catch {
    return false;
  }
}

function isValidCommit(value) {
  if (!isNonEmptyString(value)) return false;
  if (value === "local") return true;
  return /^[0-9a-f]{40}$/i.test(value);
}

function isValidUtcTimestamp(value) {
  if (!isNonEmptyString(value)) return false;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return false;
  // Accept ISO-8601 timestamps produced by Date#toISOString.
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value);
}

function checkDistFiles() {
  if (!existsSync(dist) || !statSync(dist).isDirectory()) {
    fail("dist/ is missing; run node scripts/build.mjs first");
    return false;
  }
  pass("dist/ directory exists");

  let allPresent = true;
  for (const file of REQUIRED_FILES) {
    const path = join(dist, file.name);
    if (!existsSync(path)) {
      fail("dist/" + file.name + " is missing");
      allPresent = false;
      continue;
    }
    const stats = statSync(path);
    if (!stats.isFile()) {
      fail("dist/" + file.name + " exists but is not a file");
      allPresent = false;
      continue;
    }
    if (file.requireNonEmpty && stats.size === 0) {
      fail("dist/" + file.name + " is empty");
      allPresent = false;
      continue;
    }
    if (file.requireNonEmpty) {
      pass("dist/" + file.name + " exists and is non-empty (" + stats.size + " bytes)");
    } else {
      pass("dist/" + file.name + " exists (" + stats.size + " bytes)");
    }
  }
  return allPresent;
}

function checkStatusJson() {
  const path = join(dist, "status.json");
  if (!existsSync(path)) {
    fail("cannot parse dist/status.json because the file is missing");
    return;
  }

  let raw;
  try {
    raw = readFileSync(path, "utf8");
  } catch (err) {
    fail("cannot read dist/status.json: " + (err && err.message ? err.message : String(err)));
    return;
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    fail("dist/status.json is not valid JSON: " + (err && err.message ? err.message : String(err)));
    return;
  }

  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    fail("dist/status.json must be a JSON object");
    return;
  }
  pass("dist/status.json parses as a JSON object");

  for (const [field, expected] of Object.entries(EXPECTED_STATUS)) {
    if (!(field in data)) {
      fail("dist/status.json is missing required field " + field);
      continue;
    }
    if (data[field] !== expected) {
      fail(
        "dist/status.json field " +
          field +
          " is " +
          JSON.stringify(data[field]) +
          ", expected " +
          JSON.stringify(expected)
      );
      continue;
    }
    pass("status.json " + field + " === " + JSON.stringify(expected));
  }

  if (!("url" in data)) {
    fail("dist/status.json is missing required field url");
  } else if (!isValidHttpUrl(data.url)) {
    fail("dist/status.json url is not a valid https URL: " + JSON.stringify(data.url));
  } else {
    pass("status.json url is a valid https URL");
  }

  if (!("repository" in data)) {
    fail("dist/status.json is missing required field repository");
  } else if (!isValidHttpUrl(data.repository)) {
    fail(
      "dist/status.json repository is not a valid https URL: " + JSON.stringify(data.repository)
    );
  } else {
    pass("status.json repository is a valid https URL");
  }

  if (!("commit" in data)) {
    fail("dist/status.json is missing required field commit");
  } else if (!isValidCommit(data.commit)) {
    fail(
      "dist/status.json commit is not a 40-character hex SHA or \"local\": " +
        JSON.stringify(data.commit)
    );
  } else {
    pass("status.json commit is valid (" + data.commit + ")");
  }

  if (!("updated_at_utc" in data)) {
    fail("dist/status.json is missing required field updated_at_utc");
  } else if (!isValidUtcTimestamp(data.updated_at_utc)) {
    fail(
      "dist/status.json updated_at_utc is not a valid UTC ISO-8601 timestamp: " +
        JSON.stringify(data.updated_at_utc)
    );
  } else {
    pass("status.json updated_at_utc is valid (" + data.updated_at_utc + ")");
  }
}

function checkIndexHtml() {
  const path = join(dist, "index.html");
  if (!existsSync(path)) {
    fail("cannot inspect dist/index.html because the file is missing");
    return;
  }

  let html;
  try {
    html = readFileSync(path, "utf8");
  } catch (err) {
    fail("cannot read dist/index.html: " + (err && err.message ? err.message : String(err)));
    return;
  }

  if (html.includes(LOCKED_TITLE)) {
    pass("dist/index.html preserves " + JSON.stringify(LOCKED_TITLE));
  } else {
    fail("dist/index.html is missing locked title " + JSON.stringify(LOCKED_TITLE));
  }

  for (const constant of LOCKED_CONSTANTS) {
    if (html.includes(constant)) {
      pass("dist/index.html contains locked constant " + constant);
    } else {
      fail("dist/index.html is missing locked constant " + constant);
    }
  }
}

console.log("NMP3 Live dist verification");
console.log("root: " + root);
console.log("");

checkDistFiles();
checkStatusJson();
checkIndexHtml();

console.log("");
console.log("Summary: " + passed.length + " passed, " + failures.length + " failed");

if (failures.length > 0) {
  console.log("");
  console.log("Verification failed:");
  for (const message of failures) {
    console.log("  - " + message);
  }
  process.exit(1);
}

console.log("All checks passed.");
process.exit(0);
