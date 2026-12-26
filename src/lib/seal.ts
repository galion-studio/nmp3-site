import { readCatalog, repairChunk, repairChunks, writeCatalog, PACKAGE_BYTES, type CatalogInfo } from "@/lib/catalog";

/** Roof at time zero: 28-byte head plus 507 records of 40 bytes. */
export const MAP_BYTES = 28 + 507 * 40;

/** One 64-byte line, repeated. 64 × 491,520 = 31,457,280. */
export const SEAL_LINE = 64;
export const SEAL_REPEATS = 491_520;
export const SEAL_BYTES = SEAL_LINE * SEAL_REPEATS;

/** Incompressible sample, still larger than the map, still inside the package. */
export const DENSE_BYTES = 262_144;

/** Random sample whose gzip does not fit in the 2,097,152-byte package. */
export const REFUSED_BYTES = 3_145_728;

const PASSPHRASE = "galion-heart-open";
const MAGIC = [0x53, 0x45, 0x41, 0x4c];
/** 4 magic, 4 version word, 4 raw length, 16 salt, 12 IV. */
export const SEAL_HEAD = 40;
/** AES-GCM appends a 128-bit tag. */
export const GCM_TAG = 16;

export type SealInfo = CatalogInfo & {
  plainZip: number;
  cipher: number;
  envelope: number;
};

function copy(data: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(data.byteLength);
  out.set(data);
  return out;
}

function same(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

async function gzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copy(data)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copy(data)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function deriveKey(salt: Uint8Array, passphrase: string) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: copy(salt), iterations: 1000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** The 64-byte line. 35 bytes of text, then 29 zero bytes. */
export function sealLine(): Uint8Array {
  const line = new Uint8Array(SEAL_LINE);
  line.set(new TextEncoder().encode("nmp3 cell q=0 r=0 u=-1 0 1 step +1\n"));
  return line;
}

/** 64-byte line, repeated `SEAL_REPEATS` times. The repetition is why gzip can shrink it. */
export function repeatedFile(): Uint8Array {
  const line = sealLine();
  const out = new Uint8Array(SEAL_BYTES);
  out.set(line);
  let n = line.length;
  while (n < out.length) {
    const take = Math.min(n, out.length - n);
    out.set(out.subarray(0, take), n);
    n += take;
  }
  return out;
}

/** xorshift bytes. This run has no repeated line, so gzip does not shrink it. */
export function denseFile(length: number, seed = 0x6d2b79f5): Uint8Array {
  const out = new Uint8Array(length);
  let x = seed >>> 0;
  for (let i = 0; i < out.length; i += 1) {
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), 61);
    out[i] = x & 255;
  }
  return out;
}

async function envelopeOf(plain: Uint8Array, passphrase: string): Promise<{ bytes: Uint8Array; zip: number; cipher: number }> {
  const zipped = await gzip(plain);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(salt, passphrase);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: copy(iv) }, key, copy(zipped)));
  const bytes = new Uint8Array(SEAL_HEAD + cipher.length);
  const view = new DataView(bytes.buffer);
  bytes.set(MAGIC, 0);
  bytes[4] = 1;
  view.setUint32(8, plain.length, true);
  bytes.set(salt, 12);
  bytes.set(iv, 28);
  bytes.set(cipher, SEAL_HEAD);
  return { bytes, zip: zipped.length, cipher: cipher.length };
}

/** Gzip, AES-256-GCM, then the NMPK catalog. */
export async function writeSeal(plain: Uint8Array, passphrase = PASSPHRASE): Promise<{ file: Uint8Array; info: SealInfo }> {
  const packed = await envelopeOf(plain, passphrase);
  const written = await writeCatalog(packed.bytes);
  return {
    file: written.file,
    info: {
      ...written.info,
      plainZip: packed.zip,
      cipher: packed.cipher,
      envelope: packed.bytes.length,
    },
  };
}

/** Read the catalog, decrypt, and gunzip. */
export async function readSeal(file: Uint8Array, passphrase = PASSPHRASE): Promise<Uint8Array> {
  const envelope = await readCatalog(file);
  if (envelope.length < SEAL_HEAD + GCM_TAG) throw new Error("Seal is too short");
  if (envelope[0] !== MAGIC[0] || envelope[1] !== MAGIC[1] || envelope[2] !== MAGIC[2] || envelope[3] !== MAGIC[3]) {
    throw new Error("Seal magic is not SEAL");
  }
  if (envelope[4] !== 1) throw new Error("Unknown seal version");
  const view = new DataView(envelope.buffer, envelope.byteOffset, envelope.byteLength);
  const rawLen = view.getUint32(8, true);
  const salt = envelope.subarray(12, 28);
  const iv = envelope.subarray(28, 40);
  const cipher = envelope.subarray(SEAL_HEAD);
  const key = await deriveKey(salt, passphrase);
  const zipped = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: copy(iv) }, key, copy(cipher)));
  const plain = await gunzip(zipped);
  if (plain.length !== rawLen) throw new Error("Seal length does not match");
  return plain;
}

function wipeChunk(file: Uint8Array, index: number) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const chunks = view.getUint16(16, true);
  const body = 84 + chunks * 8;
  const offset = view.getUint32(84 + index * 8, true);
  const length = view.getUint32(84 + index * 8 + 4, true);
  file.fill(0, body + offset, body + offset + length);
}

export type SealRun = {
  raw: number;
  plainZip: number;
  cipher: number;
  envelope: number;
  chunks: number;
  packageBytes: number;
  match: boolean;
  repaired: boolean;
  twoRepaired: boolean;
  wrongKeyFails: boolean;
  tamperFails: boolean;
  reseal: boolean;
  tag: number;
  head: number;
};

function flipStoredByte(file: Uint8Array) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const chunks = view.getUint16(16, true);
  const body = 84 + chunks * 8;
  file[body] ^= 0xff;
}

/** Seal, open, rebuild one wiped chunk and two wiped chunks, and reject a wrong passphrase and a flipped byte. */
export async function proveSeal(plain: Uint8Array): Promise<SealRun> {
  const written = await writeSeal(plain);
  const opened = await readSeal(written.file);
  const one = written.file.slice();
  wipeChunk(one, 0);
  const repaired = await readSeal(repairChunk(one, 0));
  let twoRepaired = false;
  if (written.info.chunks >= 2) {
    const two = written.file.slice();
    wipeChunk(two, 0);
    wipeChunk(two, 1);
    twoRepaired = same(await readSeal(repairChunks(two, [0, 1])), plain);
  }
  let wrongKeyFails = false;
  try {
    await readSeal(written.file, "wrong-passphrase");
  } catch {
    wrongKeyFails = true;
  }
  const flipped = written.file.slice();
  flipStoredByte(flipped);
  let tamperFails = false;
  try {
    await readSeal(flipped);
  } catch {
    tamperFails = true;
  }
  const again = await writeSeal(plain);
  const reseal = same(await readSeal(again.file), plain) && !same(again.file, written.file);
  return {
    raw: plain.length,
    plainZip: written.info.plainZip,
    cipher: written.info.cipher,
    envelope: written.info.envelope,
    chunks: written.info.chunks,
    packageBytes: written.info.packageBytes,
    match: same(opened, plain),
    repaired: same(repaired, plain),
    twoRepaired,
    wrongKeyFails,
    tamperFails,
    reseal,
    tag: written.info.cipher - written.info.plainZip,
    head: written.info.envelope - written.info.cipher,
  };
}

/** Integer identities of the seal. They do not allocate the 31,457,280-byte file. */
export function sealIdentities() {
  const line = sealLine();
  const text = new TextEncoder().encode("nmp3 cell q=0 r=0 u=-1 0 1 step +1\n");
  let pad = 0;
  for (let i = text.length; i < line.length; i += 1) if (line[i] === 0) pad += 1;
  const copies = Math.floor(SEAL_BYTES / MAP_BYTES);
  const remainder = SEAL_BYTES - copies * MAP_BYTES;
  const head = 4 + 4 + 4 + 16 + 12;
  return {
    map: MAP_BYTES,
    line: line.length,
    text: text.length,
    pad,
    file: SEAL_BYTES,
    copies,
    remainder,
    head,
    tag: GCM_TAG,
    dense: DENSE_BYTES,
    refused: REFUSED_BYTES,
    packageBytes: PACKAGE_BYTES,
    textMatches: text.every((byte, i) => line[i] === byte),
  };
}
