import { HEX_RADIUS, hexByte, hexDisk } from "@/lib/hex4";

/** Largest package this catalog will write. A larger gzip does not fit and is not stored. */
export const PACKAGE_BYTES = 2 * 1024 * 1024;
/** Cells on one sheet. The sector pad is one byte per cell, not stored payload. */
export const SECTOR_CELLS = 169;
export const SECTORS = 3;
/** A chunk is at most this many bytes of the gzip body. */
export const CHUNK = 65536;

/** Chunk n is mixed with this sector. Three sectors, then the count repeats. */
export function chunkSector(n: number): number {
  return n % SECTORS;
}

/** Sector 0 is u = 0. Sector 1 is u = −1. Sector 2 is u = 1. */
export function sectorHeight(sector: number): number {
  return [0, -1, 1][chunkSector(sector)]!;
}

const MAGIC = [0x4e, 0x4d, 0x50, 0x4b];
const HEADER = 84;

export type CatalogInfo = {
  raw: number;
  zip: number;
  chunks: number;
  sectors: number;
  packageBytes: number;
};

function copy(data: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(data.byteLength);
  out.set(data);
  return out;
}

async function gzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copy(data)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copy(data)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", copy(data)));
}

function same(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

function chunkCount(gzipLen: number): number {
  return Math.max(1, Math.ceil(gzipLen / CHUNK));
}

/** Sector 0 is the middle sheet. Sector 1 is the sheet below. Sector 2 is the sheet above. */
function sectorPad(s: number): Uint8Array {
  const u = sectorHeight(s);
  const disk = hexDisk(HEX_RADIUS);
  if (disk.length !== SECTOR_CELLS) throw new Error("Sector pad is not 169 cells");
  const out = new Uint8Array(disk.length);
  disk.forEach((cell, i) => {
    out[i] = hexByte({ q: cell.q, r: cell.r, u }, 0);
  });
  return out;
}

const PARITY_MAGIC = [0x50, 0x41, 0x52, 0x31];
const PAR2_MAGIC = [0x50, 0x41, 0x52, 0x32];
const PARITY_HEADER = 8;

type ChunkRec = { offset: number; length: number };

function parityWidth(plan: ChunkRec[]): number {
  let width = 0;
  for (const rec of plan) if (rec.length > width) width = rec.length;
  return width;
}

/** Gzip-body offset and length. The XOR'd body is packed in that order after the table. */
function chunkPlan(gzipLen: number): ChunkRec[] {
  const count = chunkCount(gzipLen);
  const recs: ChunkRec[] = [];
  let at = 0;
  for (let i = 0; i < count; i += 1) {
    const length = gzipLen > at ? Math.min(CHUNK, gzipLen - at) : 0;
    recs.push({ offset: at, length });
    at += length;
  }
  return recs;
}

/** GF(2^8) with polynomial 0x11d. A set high bit reduces the shifted byte by 0x1d. */
function mul(a: number, b: number): number {
  let x = a & 0xff;
  let y = b & 0xff;
  let p = 0;
  for (let i = 0; i < 8; i += 1) {
    if (y & 1) p ^= x;
    const hi = x & 0x80;
    x = (x << 1) & 0xff;
    if (hi) x ^= 0x1d;
    y >>= 1;
  }
  return p;
}

/** 2^c in GF(2^8). gpow(0) is 1. */
function gpow(c: number): number {
  let x = 1;
  let base = 2;
  let exp = c;
  while (exp > 0) {
    if (exp & 1) x = mul(x, base);
    base = mul(base, base);
    exp >>= 1;
  }
  return x;
}

const INV = new Uint8Array(256);

function inv(a: number): number {
  const x = a & 0xff;
  if (x === 0) throw new Error("Inverse of 0");
  const cached = INV[x]!;
  if (cached !== 0) return cached;
  let y = 1;
  let base = x;
  let exp = 254;
  while (exp > 0) {
    if (exp & 1) y = mul(y, base);
    base = mul(base, base);
    exp >>= 1;
  }
  INV[x] = y;
  return y;
}

function div(a: number, b: number): number {
  return mul(a, inv(b));
}

/**
 * Gzip one file, list its 64 KB chunks, and XOR each chunk with that sector's pad.
 * The file is the header, the chunk list, those compressed bytes, then PAR1 and PAR2.
 * PAR1 is the XOR of the stored chunks. PAR2 weights each chunk by 2^c in GF(2^8).
 * One or two missing chunks can be rebuilt from those blocks.
 */
export async function writeCatalog(bytes: Uint8Array): Promise<{ file: Uint8Array; info: CatalogInfo }> {
  if (bytes.length > 0xffffffff) throw new Error(`raw ${bytes.length} does not fit in ${PACKAGE_BYTES}`);
  const zipped = await gzip(bytes);
  const zip = zipped.length;
  const plan = chunkPlan(zip);
  const chunks = plan.length;
  const width = parityWidth(plan);
  const body = HEADER + chunks * 8;
  const packageBytes = body + zip + (PARITY_HEADER + width) * 2;
  if (packageBytes > PACKAGE_BYTES) throw new Error(`compressed ${zip} does not fit in ${PACKAGE_BYTES}`);
  const rawSha = await sha256(bytes);
  const zipSha = await sha256(zipped);
  const file = new Uint8Array(packageBytes);
  const view = new DataView(file.buffer);
  file.set(MAGIC, 0);
  file[4] = 1;
  file[5] = HEX_RADIUS;
  file[6] = SECTORS;
  file[7] = 0;
  view.setUint32(8, bytes.length, true);
  view.setUint32(12, zip, true);
  view.setUint16(16, chunks, true);
  view.setUint16(18, SECTORS, true);
  file.set(rawSha, 20);
  file.set(zipSha, 52);
  for (let c = 0; c < plan.length; c += 1) {
    const rec = plan[c]!;
    view.setUint32(HEADER + c * 8, rec.offset, true);
    view.setUint32(HEADER + c * 8 + 4, rec.length, true);
    const pad = sectorPad(chunkSector(c));
    for (let i = 0; i < rec.length; i += 1) {
      file[body + rec.offset + i] = zipped[rec.offset + i]! ^ pad[i % pad.length]!;
    }
  }
  const parAt = body + zip;
  const par2At = parAt + PARITY_HEADER + width;
  file.set(PARITY_MAGIC, parAt);
  view.setUint32(parAt + 4, width, true);
  file.set(PAR2_MAGIC, par2At);
  view.setUint32(par2At + 4, width, true);
  for (let c = 0; c < plan.length; c += 1) {
    const rec = plan[c]!;
    const coef = gpow(c);
    for (let i = 0; i < rec.length; i += 1) {
      const stored = file[body + rec.offset + i]!;
      file[parAt + PARITY_HEADER + i] ^= stored;
      file[par2At + PARITY_HEADER + i] ^= mul(stored, coef);
    }
  }
  return {
    file,
    info: { raw: bytes.length, zip, chunks, sectors: SECTORS, packageBytes },
  };
}

/** Check the catalog, undo each sector XOR, and gunzip. A mismatch throws. */
export async function readCatalog(file: Uint8Array): Promise<Uint8Array> {
  if (file.length < HEADER || file[0] !== 0x4e || file[1] !== 0x4d || file[2] !== 0x50 || file[3] !== 0x4b) {
    throw new Error("Not an NMPK catalog");
  }
  if (file[4] !== 1) throw new Error("Unknown catalog version");
  if (file[5] !== HEX_RADIUS) throw new Error("Catalog radius does not match this disk");
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const sectorCount = view.getUint16(18, true);
  if (file[6] !== SECTORS || sectorCount !== SECTORS) throw new Error("Catalog sector count is not 3");
  const rawLen = view.getUint32(8, true);
  const zip = view.getUint32(12, true);
  const chunks = view.getUint16(16, true);
  const body = HEADER + chunks * 8;
  if (chunks !== chunkCount(zip) || body + zip > file.length) throw new Error("Catalog package overruns the file");
  const zipped = new Uint8Array(zip);
  let covered = 0;
  for (let c = 0; c < chunks; c += 1) {
    const offset = view.getUint32(HEADER + c * 8, true);
    const length = view.getUint32(HEADER + c * 8 + 4, true);
    if (offset !== covered || body + offset + length > file.length || covered + length > zip) {
      throw new Error("Chunk record does not match");
    }
    const pad = sectorPad(chunkSector(c));
    for (let i = 0; i < length; i += 1) zipped[offset + i] = file[body + offset + i]! ^ pad[i % pad.length]!;
    covered += length;
  }
  if (covered !== zip) throw new Error("Chunk record does not match");
  const zipSha = await sha256(zipped);
  if (!same(zipSha, file.subarray(52, 84))) throw new Error("Gzip sha256 mismatch");
  const bytes = await gunzip(zipped);
  if (bytes.length !== rawLen) throw new Error("Decompressed length does not match the header");
  const rawSha = await sha256(bytes);
  if (!same(rawSha, file.subarray(20, 52))) throw new Error("Raw sha256 mismatch");
  return bytes;
}

/** Copy the file and rebuild one or two chunks from PAR1 and PAR2. */
export function repairChunks(file: Uint8Array, indices: number[]): Uint8Array {
  const out = copy(file);
  if (indices.length !== 1 && indices.length !== 2) throw new Error("Chunk index is out of range");
  const a = indices[0]!;
  const b = indices.length === 2 ? indices[1]! : null;
  if (!Number.isInteger(a) || a < 0) throw new Error("Chunk index is out of range");
  if (b !== null && (!Number.isInteger(b) || b < 0 || b === a)) throw new Error("Chunk index is out of range");
  if (out.length < 18) throw new Error("PAR2 is missing");
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  const zip = view.getUint32(12, true);
  const chunks = view.getUint16(16, true);
  if (a >= chunks || (b !== null && b >= chunks)) throw new Error("Chunk index is out of range");
  const body = HEADER + chunks * 8;
  const parAt = body + zip;
  if (body > out.length || parAt + PARITY_HEADER > out.length) throw new Error("PAR2 is missing");
  if (
    out[parAt] !== PARITY_MAGIC[0] ||
    out[parAt + 1] !== PARITY_MAGIC[1] ||
    out[parAt + 2] !== PARITY_MAGIC[2] ||
    out[parAt + 3] !== PARITY_MAGIC[3]
  ) {
    throw new Error("PAR2 is missing");
  }
  const width = view.getUint32(parAt + 4, true);
  const par2At = parAt + PARITY_HEADER + width;
  if (parAt + PARITY_HEADER + width > out.length || par2At + PARITY_HEADER > out.length) {
    throw new Error("PAR2 is missing");
  }
  if (
    out[par2At] !== PAR2_MAGIC[0] ||
    out[par2At + 1] !== PAR2_MAGIC[1] ||
    out[par2At + 2] !== PAR2_MAGIC[2] ||
    out[par2At + 3] !== PAR2_MAGIC[3]
  ) {
    throw new Error("PAR2 is missing");
  }
  const width2 = view.getUint32(par2At + 4, true);
  if (width2 !== width || par2At + PARITY_HEADER + width > out.length) throw new Error("PAR2 is missing");
  const recs: ChunkRec[] = [];
  for (let c = 0; c < chunks; c += 1) {
    recs.push({
      offset: view.getUint32(HEADER + c * 8, true),
      length: view.getUint32(HEADER + c * 8 + 4, true),
    });
  }
  if (b === null) {
    const target = recs[a]!;
    for (let i = 0; i < target.length; i += 1) {
      let value = i < width ? out[parAt + PARITY_HEADER + i]! : 0;
      for (let c = 0; c < chunks; c += 1) {
        if (c === a) continue;
        const rec = recs[c]!;
        if (i < rec.length) value ^= out[body + rec.offset + i]!;
      }
      out[body + target.offset + i] = value;
    }
    return out;
  }
  const ga = gpow(a);
  const gb = gpow(b);
  const denom = ga ^ gb;
  const coef: number[] = [];
  for (let c = 0; c < chunks; c += 1) coef.push(gpow(c));
  const recA = recs[a]!;
  const recB = recs[b]!;
  const limit = Math.max(recA.length, recB.length);
  for (let i = 0; i < limit; i += 1) {
    let p = i < width ? out[parAt + PARITY_HEADER + i]! : 0;
    let q = i < width ? out[par2At + PARITY_HEADER + i]! : 0;
    for (let c = 0; c < chunks; c += 1) {
      if (c === a || c === b) continue;
      const rec = recs[c]!;
      if (i >= rec.length) continue;
      const stored = out[body + rec.offset + i]!;
      p ^= stored;
      q ^= mul(stored, coef[c]!);
    }
    const xa = div(q ^ mul(p, gb), denom);
    const xb = p ^ xa;
    if (i < recA.length) out[body + recA.offset + i] = xa;
    if (i < recB.length) out[body + recB.offset + i] = xb;
  }
  return out;
}

/** Copy the file and write chunk `index` back from the parity blocks. */
export function repairChunk(file: Uint8Array, index: number): Uint8Array {
  return repairChunks(file, [index]);
}
