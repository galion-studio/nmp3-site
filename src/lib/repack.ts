export type CorpusKind = "copies" | "source" | "noise" | "zeros";

export type BenchResult = {
  kind: CorpusKind;
  rawBytes: number;
  uniqueBytes: number;
  solidBytes: number;
  dedupBytes: number;
  solidRatio: number;
  dedupRatio: number;
  restoredMatch: boolean;
  ms: number;
};

const GB = 1024 ** 3;
const MB = 1024 ** 2;

export const CLAIM_ORIGINAL = 200 * GB;
export const CLAIM_PACKAGE = 60 * MB;

export function claimRatio(original = CLAIM_ORIGINAL, pkg = CLAIM_PACKAGE): number {
  return original / pkg;
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  const digits = v >= 100 || i === 0 ? 0 : v >= 10 ? 1 : 2;
  return `${v.toFixed(digits)} ${units[i]}`;
}

export function formatRatio(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "—";
  if (n >= 100) return `${Math.round(n).toLocaleString()}×`;
  if (n >= 10) return `${n.toFixed(1)}×`;
  return `${n.toFixed(2)}×`;
}

function copyBytes(data: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  return copy;
}

async function sha256(data: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", copyBytes(data));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function gzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copyBytes(data)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copyBytes(data)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function fillSource(raw: Uint8Array) {
  const line = new TextEncoder().encode(
    "fn step(x: u32) -> u32 { let mut a = x; for i in 0..32u32 { a = a.wrapping_mul(33).wrapping_add(i); } a }\n",
  );
  for (let o = 0; o < raw.length; o += line.length) {
    raw.set(line.subarray(0, Math.min(line.length, raw.length - o)), o);
  }
}

function fillBlock(block: Uint8Array) {
  for (let i = 0; i < block.length; i++) block[i] = (i * 17 + (i % 251)) & 255;
}

export function buildRaw(kind: CorpusKind, bytes: number, copies: number): { raw: Uint8Array; unique: Uint8Array } {
  const raw = new Uint8Array(bytes);
  if (kind === "zeros") return { raw, unique: raw };
  if (kind === "noise") {
    crypto.getRandomValues(raw);
    return { raw, unique: raw };
  }
  if (kind === "source") {
    fillSource(raw);
    return { raw, unique: raw };
  }
  const uniqueLen = Math.max(256, Math.floor(bytes / Math.max(1, copies)));
  const unique = new Uint8Array(uniqueLen);
  fillBlock(unique);
  for (let o = 0; o < bytes; o += uniqueLen) {
    raw.set(unique.subarray(0, Math.min(uniqueLen, bytes - o)), o);
  }
  return { raw, unique };
}

export async function runBench(kind: CorpusKind, bytes: number, copies: number): Promise<BenchResult> {
  const t0 = performance.now();
  const { raw, unique } = buildRaw(kind, bytes, copies);
  const before = await sha256(raw);

  const solid = await gzip(raw);
  const solidBack = await gunzip(solid);

  let packed = solid;
  let restored = solidBack;
  if (kind === "copies") {
    const header = new Uint8Array(8);
    new DataView(header.buffer).setUint32(0, raw.length);
    new DataView(header.buffer).setUint32(4, unique.length);
    const body = await gzip(unique);
    packed = new Uint8Array(header.length + body.length);
    packed.set(header, 0);
    packed.set(body, header.length);
    const backUnique = await gunzip(body);
    restored = new Uint8Array(raw.length);
    for (let o = 0; o < raw.length; o += backUnique.length) {
      restored.set(backUnique.subarray(0, Math.min(backUnique.length, raw.length - o)), o);
    }
  }

  const after = await sha256(restored);
  return {
    kind,
    rawBytes: raw.length,
    uniqueBytes: unique.length,
    solidBytes: solid.length,
    dedupBytes: packed.length,
    solidRatio: raw.length / solid.length,
    dedupRatio: raw.length / packed.length,
    restoredMatch: before === after && solidBack.length === raw.length,
    ms: Math.round(performance.now() - t0),
  };
}

export function projectPackage(originalBytes: number, ratio: number): number {
  if (ratio <= 0) return Infinity;
  return originalBytes / ratio;
}

export function projectRestore(packageBytes: number, ratio: number): number {
  return packageBytes * ratio;
}
