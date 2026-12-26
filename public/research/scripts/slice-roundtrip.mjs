import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const files = ["chain/src/main.rs", "CURSOR.md", "public/favicon.svg"];
const MAGIC = [0x48, 0x58, 0x53, 0x4c];

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

let failed = false;
try {
  const { writeSlice, readSlice, slicePad } = await server.ssrLoadModule("/src/lib/sliceio.ts");
  for (const filePath of files) {
    const raw = readFileSync(filePath);
    const written = await writeSlice(new Uint8Array(raw), 0);
    const back = await readSlice(written.file);
    const before = createHash("sha256").update(raw).digest("hex");
    const after = createHash("sha256").update(back).digest("hex");
    const match = before === after && back.length === raw.length;
    const magicOk =
      written.file.length >= 5 &&
      MAGIC.every((byte, i) => written.file[i] === byte) &&
      written.file[4] === 1;
    const padOk = written.pad === 169 && slicePad(0).length === 169;
    const sizeOk = written.file.length === written.zip + 20;
    console.log(
      JSON.stringify({
        file: filePath,
        raw: written.raw,
        gzip: written.zip,
        package: written.file.length,
        pad: written.pad,
        match,
      }),
    );
    if (!match || !magicOk || !padOk || !sizeOk) failed = true;
  }
} catch (err) {
  console.error(err);
  failed = true;
} finally {
  await server.close();
}

if (failed) process.exit(1);
