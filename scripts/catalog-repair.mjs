import { createServer } from "vite";

const RAW_LEN = 200000;
const HEADER = 84;
const LINE = new TextEncoder().encode("fn step(x: u32) -> u32 { a = a.wrapping_mul(33); }\n");

function repeatBuffer() {
  const raw = new Uint8Array(RAW_LEN);
  for (let offset = 0; offset < raw.length; offset += LINE.length) {
    raw.set(LINE.subarray(0, Math.min(LINE.length, raw.length - offset)), offset);
  }
  return raw;
}

function sameBytes(left, right) {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

function zeroChunk(file, index) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const chunks = view.getUint16(16, true);
  const body = HEADER + chunks * 8;
  const offset = view.getUint32(HEADER + index * 8, true);
  const length = view.getUint32(HEADER + index * 8 + 4, true);
  file.fill(0, body + offset, body + offset + length);
}

async function repairedFile(repairChunk, file, index) {
  const result = await repairChunk(file, index);
  return result instanceof Uint8Array ? result : file;
}

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

let failed = false;
try {
  const { writeCatalog, readCatalog, repairChunk } = await server.ssrLoadModule("/src/lib/catalog.ts");
  const raw = repeatBuffer();
  const written = await writeCatalog(raw);
  const info = written.info;

  const copy = new Uint8Array(written.file);
  zeroChunk(copy, 0);
  const restored = await readCatalog(await repairedFile(repairChunk, copy, 0));
  if (!sameBytes(restored, raw)) {
    failed = true;
  } else {
    let twoMissing = "skipped";
    if (info.chunks >= 2) {
      const both = new Uint8Array(written.file);
      zeroChunk(both, 0);
      zeroChunk(both, 1);
      let detected = false;
      try {
        const back = await readCatalog(await repairedFile(repairChunk, both, 0));
        detected = !sameBytes(back, raw);
      } catch {
        detected = true;
      }
      if (!detected) failed = true;
      twoMissing = true;
    }
    if (!failed) {
      console.log(
        JSON.stringify({
          raw: info.raw,
          zip: info.zip,
          chunks: info.chunks,
          packageBytes: info.packageBytes,
          repaired: true,
          twoMissing,
        }),
      );
    }
  }
} finally {
  await server.close();
}

if (failed) process.exit(1);
