import { createServer } from "vite";

const REPEAT_LEN = 30 * 1024 * 1024;
const RANDOM_LEN = 3 * 1024 * 1024;
const BLOCK = 65536;
const LINE = new TextEncoder().encode("fn step(x: u32) -> u32 { a = a.wrapping_mul(33); }\n");

function repeatBuffer() {
  const raw = new Uint8Array(REPEAT_LEN);
  for (let offset = 0; offset < raw.length; offset += LINE.length) {
    raw.set(LINE.subarray(0, Math.min(LINE.length, raw.length - offset)), offset);
  }
  return raw;
}

function randomBuffer() {
  const raw = new Uint8Array(RANDOM_LEN);
  for (let offset = 0; offset < raw.length; offset += BLOCK) {
    crypto.getRandomValues(raw.subarray(offset, Math.min(offset + BLOCK, raw.length)));
  }
  return raw;
}

function sameBytes(left, leftAt, right, rightAt, length) {
  for (let i = 0; i < length; i += 1) {
    if (left[leftAt + i] !== right[rightAt + i]) return false;
  }
  return true;
}

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

let writeCatalog;
let readCatalog;
let failed = false;
try {
  ({ writeCatalog, readCatalog } = await server.ssrLoadModule("/src/lib/catalog.ts"));

  const raw = repeatBuffer();
  const written = await writeCatalog(raw);
  const restored = await readCatalog(written.file);
  const info = written.info;
  const match =
    restored.length === REPEAT_LEN &&
    sameBytes(restored, 0, raw, 0, 64) &&
    sameBytes(restored, restored.length - 64, raw, raw.length - 64, 64);
  console.log(
    JSON.stringify({
      kind: "repeat",
      raw: info.raw,
      zip: info.zip,
      chunks: info.chunks,
      sectors: info.sectors,
      packageBytes: info.packageBytes,
      match,
    }),
  );
  if (!match) failed = true;

  const noise = randomBuffer();
  let threw = false;
  try {
    await writeCatalog(noise);
  } catch {
    threw = true;
  }
  if (!threw) {
    failed = true;
  } else {
    console.log(JSON.stringify({ kind: "random", raw: noise.length, fit: false }));
  }
} finally {
  await server.close();
}

if (failed) process.exit(1);

