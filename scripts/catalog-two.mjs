import { createServer } from "vite";

const RAW_LEN = 200 * 1024;
const BLOCK = 65536;
const HEADER = 84;

function randomBuffer() {
  const raw = new Uint8Array(RAW_LEN);
  for (let offset = 0; offset < raw.length; offset += BLOCK) {
    crypto.getRandomValues(raw.subarray(offset, Math.min(offset + BLOCK, raw.length)));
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

async function repairedFile(repairChunks, file, indices) {
  const result = await repairChunks(file, indices);
  return result instanceof Uint8Array ? result : file;
}

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

let failed = false;
try {
  const { writeCatalog, readCatalog, repairChunks } = await server.ssrLoadModule("/src/lib/catalog.ts");
  const raw = randomBuffer();
  const written = await writeCatalog(raw);
  const info = written.info;
  if (info.chunks < 3) {
    failed = true;
  } else {
    const damaged = new Uint8Array(written.file);
    zeroChunk(damaged, 0);
    zeroChunk(damaged, 1);
    let twoMatch = false;
    try {
      const restored = await readCatalog(await repairedFile(repairChunks, damaged, [0, 1]));
      twoMatch = sameBytes(restored, raw);
    } catch {
      twoMatch = false;
    }
    if (!twoMatch) {
      failed = true;
    } else {
      const three = new Uint8Array(written.file);
      zeroChunk(three, 0);
      zeroChunk(three, 1);
      zeroChunk(three, 2);
      let notRestored = false;
      try {
        const back = await readCatalog(await repairedFile(repairChunks, three, [0, 1]));
        notRestored = !sameBytes(back, raw);
      } catch {
        notRestored = true;
      }
      let threeThrows = false;
      try {
        await repairChunks(three, [0, 1, 2]);
      } catch {
        threeThrows = true;
      }
      if (!notRestored || !threeThrows) {
        failed = true;
      } else {
        console.log(
          JSON.stringify({
            raw: info.raw,
            zip: info.zip,
            chunks: info.chunks,
            packageBytes: info.packageBytes,
            twoMissing: true,
            threeMissing: "not restored",
          }),
        );
      }
    }
  }
} finally {
  await server.close();
}

if (failed) process.exit(1);
