import { encodeSvox, type Voxel } from "@/lib/sparse";
import { HEX_RADIUS } from "@/lib/hex4";

const MAGIC = [0x4e, 0x4d, 0x50, 0x33];
const PASSPHRASE = "galion-heart-open";

export const HEART_BYTES = 2 * 1024 * 1024;
export const WITNESS_PAYLOAD = 397333;
export const MAX_LAYERS = 8;

export function chainPlan(bytes: bigint): { txs: bigint } {
  if (bytes < 0n) throw new Error("Size is negative");
  if (bytes === 0n) return { txs: 0n };
  return { txs: (bytes + BigInt(WITNESS_PAYLOAD) - 1n) / BigInt(WITNESS_PAYLOAD) };
}

export function witnessPieces(file: Uint8Array): Uint8Array[] {
  if (file.length === 0) return [];
  const pieces: Uint8Array[] = [];
  for (let at = 0; at < file.length; at += WITNESS_PAYLOAD) {
    pieces.push(file.subarray(at, Math.min(file.length, at + WITNESS_PAYLOAD)));
  }
  return pieces;
}

export function joinWitness(pieces: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const piece of pieces) total += piece.length;
  const out = new Uint8Array(total);
  let at = 0;
  for (const piece of pieces) {
    out.set(piece, at);
    at += piece.length;
  }
  return out;
}

export async function buildHeartPackage(layers: NoiseMap[]): Promise<{ packed: Uint8Array; file: Uint8Array; txs: bigint }> {
  const report = await packStack(layers);
  if (report.packed.length > HEART_BYTES) throw new Error("Packed recipe exceeds 2 MB");
  const file = new Uint8Array(32 + report.packed.length);
  const view = new DataView(file.buffer);
  file.set([0x48, 0x52, 0x54, 0x50], 0);
  view.setUint8(4, 4);
  view.setBigUint64(5, SPAN_200GB, true);
  view.setUint32(13, report.packed.length, true);
  file.set([0x48, 0x45, 0x58, 0x33], 17);
  view.setUint8(21, HEX_RADIUS);
  view.setUint8(22, 3);
  view.setUint8(23, 0);
  view.setUint32(24, 0x4b4b5233, true);
  view.setFloat32(28, 0.5, true);
  file.set(report.packed, 32);
  return { packed: report.packed, file, txs: chainPlan(BigInt(file.length)).txs };
}

export async function openHeartPackage(file: Uint8Array): Promise<NoiseMap[]> {
  if (file.length < 17 || file[0] !== 0x48 || file[1] !== 0x52 || file[2] !== 0x54 || file[3] !== 0x50) {
    throw new Error("Not a heart package");
  }
  const version = file[4];
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (version === 1) {
    const len = view.getUint32(13, true);
    if (17 + len > file.length) throw new Error("Package length overruns the file");
    return [await unpackMap(file.slice(17, 17 + len))];
  }
  if (version === 2) {
    const len = view.getUint32(13, true);
    if (17 + len > file.length) throw new Error("Package length overruns the file");
    return unpackStack(file.slice(17, 17 + len));
  }
  if (version === 4) {
    if (file.length < 32) throw new Error("Package length overruns the file");
    if (file[17] !== 0x48 || file[18] !== 0x45 || file[19] !== 0x58 || file[20] !== 0x33) {
      throw new Error("This package is not the hex disk");
    }
    if (file[21] !== 3 && file[21] !== HEX_RADIUS) throw new Error("Heart radius is not this disk");
    const len = view.getUint32(13, true);
    if (32 + len > file.length) throw new Error("Package length overruns the file");
    return unpackStack(file.slice(32, 32 + len));
  }
  if (version === 3) {
    const recipeLen = view.getUint32(17, true);
    if (21 + recipeLen > file.length) throw new Error("Package length overruns the file");
    return unpackStack(file.slice(21, 21 + recipeLen));
  }
  throw new Error("Unknown package version");
}

export async function embedInNoise(
  layers: NoiseMap[],
  bytes: Uint8Array,
): Promise<{ file: Uint8Array; stored: number; room: number }> {
  const report = await packStack(layers);
  const head = 21;
  const room = HEART_BYTES - head - report.packed.length;
  if (room < 1) throw new Error("The recipe already fills the 2 MB heart");
  const stored = Math.min(bytes.length, room);
  const residual = new Uint8Array(stored);
  for (let i = 0; i < stored; i += 1) residual[i] = bytes[i]! ^ stackByte(layers, BigInt(i));
  const file = new Uint8Array(head + report.packed.length + stored);
  const view = new DataView(file.buffer);
  file.set([0x48, 0x52, 0x54, 0x50], 0);
  view.setUint8(4, 3);
  view.setBigUint64(5, SPAN_200GB, true);
  view.setUint32(13, stored, true);
  view.setUint32(17, report.packed.length, true);
  file.set(report.packed, head);
  file.set(residual, head + report.packed.length);
  const back = await extractEmbedded(file);
  for (let i = 0; i < stored; i += 1) {
    if (back.bytes[i] !== bytes[i]) throw new Error("Stored bytes did not match");
  }
  return { file, stored, room };
}

export async function extractEmbedded(file: Uint8Array): Promise<{ layers: NoiseMap[]; bytes: Uint8Array }> {
  if (file.length < 5 || file[4] !== 3) {
    return { layers: await openHeartPackage(file), bytes: new Uint8Array() };
  }
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const stored = view.getUint32(13, true);
  const recipeLen = view.getUint32(17, true);
  const head = 21;
  if (head + recipeLen + stored > file.length) throw new Error("Embedded file overruns the package");
  const layers = await unpackStack(file.slice(head, head + recipeLen));
  const residual = file.subarray(head + recipeLen, head + recipeLen + stored);
  const bytes = new Uint8Array(stored);
  for (let i = 0; i < stored; i += 1) bytes[i] = residual[i]! ^ stackByte(layers, BigInt(i));
  return { layers, bytes };
}

export type NoiseMap = {
  seed: number;
  octaves: number;
  frequency: number;
  persistence: number;
  lacunarity: number;
  grid: number;
  virtualBytes: number;
};

export type PackReport = {
  map: NoiseMap;
  plain: Uint8Array;
  packed: Uint8Array;
  restored: NoiseMap;
  match: boolean;
  samplesMatch: boolean;
};

export const STEPS: { id: string; label: string; virtual: number; note: string }[] = [
  {
    id: "bake",
    label: "Visible bake",
    virtual: 128 * 128 * 4,
    note: "Bytes the view actually allocates.",
  },
  {
    id: "m300",
    label: "300 MB",
    virtual: 300 * 1024 * 1024,
    note: ".kkrieger’s own conventional-size band, if the field were written out.",
  },
  {
    id: "m600",
    label: "600 MB",
    virtual: 600 * 1024 * 1024,
    note: "Upper generated band. Still one recipe.",
  },
  {
    id: "inst",
    label: "60 MB installer",
    virtual: 60 * 1024 * 1024,
    note: "Installer-sized write-out. The recipe stays far smaller.",
  },
  {
    id: "g200",
    label: "200 GB field",
    virtual: 200 * 1024 * 1024 * 1024,
    note: "Every voxel written once. The map that defines them stays inside the 2 MB heart.",
  },
];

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

function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(iz, 1440671489) ^ seed;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967296;
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function noise3(x: number, y: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const fz = fade(z - z0);
  const n000 = hash3(x0, y0, z0, seed);
  const n100 = hash3(x0 + 1, y0, z0, seed);
  const n010 = hash3(x0, y0 + 1, z0, seed);
  const n110 = hash3(x0 + 1, y0 + 1, z0, seed);
  const n001 = hash3(x0, y0, z0 + 1, seed);
  const n101 = hash3(x0 + 1, y0, z0 + 1, seed);
  const n011 = hash3(x0, y0 + 1, z0 + 1, seed);
  const n111 = hash3(x0 + 1, y0 + 1, z0 + 1, seed);
  const x00 = lerp(n000, n100, fx);
  const x10 = lerp(n010, n110, fx);
  const x01 = lerp(n001, n101, fx);
  const x11 = lerp(n011, n111, fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}

export function fbm3(x: number, y: number, z: number, map: NoiseMap): number {
  let amp = 1;
  let sum = 0;
  let norm = 0;
  let f = map.frequency;
  for (let o = 0; o < map.octaves; o++) {
    sum += noise3(x * f, y * f, z * f, (map.seed + o * 1013) >>> 0) * amp;
    norm += amp;
    amp *= map.persistence;
    f *= map.lacunarity;
  }
  return norm > 0 ? sum / norm : 0;
}

export function encodeMap(map: NoiseMap): Uint8Array {
  const buf = new ArrayBuffer(40);
  const view = new DataView(buf);
  MAGIC.forEach((b, i) => view.setUint8(i, b));
  view.setUint8(4, 1);
  view.setUint8(5, map.octaves);
  view.setUint16(6, map.grid);
  view.setUint32(8, map.seed >>> 0);
  view.setFloat32(12, map.frequency);
  view.setFloat32(16, map.persistence);
  view.setFloat32(20, map.lacunarity);
  view.setFloat64(24, map.virtualBytes);
  view.setUint32(32, 0);
  return new Uint8Array(buf);
}

export function decodeMap(bytes: Uint8Array): NoiseMap {
  if (bytes.length < 40) throw new Error("Map is shorter than 40 bytes");
  for (let i = 0; i < 4; i++) {
    if (bytes[i] !== MAGIC[i]) throw new Error("Map magic is not NMP3");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    octaves: view.getUint8(5),
    grid: view.getUint16(6),
    seed: view.getUint32(8),
    frequency: view.getFloat32(12),
    persistence: view.getFloat32(16),
    lacunarity: view.getFloat32(20),
    virtualBytes: view.getFloat64(24),
  };
}

function bytesOf(data: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  return copy;
}

async function deriveKey(salt: Uint8Array) {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(PASSPHRASE),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bytesOf(salt), iterations: 1000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function gzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytesOf(data)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytesOf(data)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function packMap(map: NoiseMap): Promise<PackReport> {
  const plain = encodeMap(map);
  const zipped = await gzip(plain);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(salt);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytesOf(zipped)));
  const packed = new Uint8Array(salt.length + iv.length + cipher.length);
  packed.set(salt, 0);
  packed.set(iv, salt.length);
  packed.set(cipher, salt.length + iv.length);

  const restored = await unpackMap(packed);
  const wire = decodeMap(plain);
  const samplesMatch = sampleCheck(wire, restored);
  const close = (a: number, b: number) => Math.abs(a - b) < 1e-5;
  const match =
    restored.seed === wire.seed &&
    restored.octaves === wire.octaves &&
    restored.grid === wire.grid &&
    close(restored.frequency, wire.frequency) &&
    close(restored.persistence, wire.persistence) &&
    close(restored.lacunarity, wire.lacunarity) &&
    restored.virtualBytes === wire.virtualBytes &&
    samplesMatch;

  return { map, plain, packed, restored, match, samplesMatch };
}

export async function unpackMap(packed: Uint8Array): Promise<NoiseMap> {
  if (packed.length < 16 + 12 + 16) throw new Error("Package is too short to decrypt");
  const salt = packed.slice(0, 16);
  const iv = packed.slice(16, 28);
  const cipher = packed.slice(28);
  const key = await deriveKey(salt);
  const zipped = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, bytesOf(cipher)));
  return decodeMap(await gunzip(zipped));
}

export function encodeStack(layers: NoiseMap[]): Uint8Array {
  if (layers.length < 1 || layers.length > MAX_LAYERS) throw new Error("A stack is 1 to 8 maps");
  const out = new Uint8Array(6 + layers.length * 40);
  out.set([0x4e, 0x4d, 0x53, 0x54, 1, layers.length], 0);
  layers.forEach((layer, i) => out.set(encodeMap(layer), 6 + i * 40));
  return out;
}

export function decodeStack(bytes: Uint8Array): NoiseMap[] {
  if (bytes.length < 6 || bytes[0] !== 0x4e || bytes[1] !== 0x4d || bytes[2] !== 0x53 || bytes[3] !== 0x54) {
    throw new Error("Stack magic is not NMST");
  }
  if (bytes[4] !== 1) throw new Error("Unknown stack version");
  const count = bytes[5];
  if (count < 1 || count > MAX_LAYERS || bytes.length < 6 + count * 40) throw new Error("Stack length does not match");
  const layers: NoiseMap[] = [];
  for (let i = 0; i < count; i++) layers.push(decodeMap(bytes.slice(6 + i * 40, 6 + (i + 1) * 40)));
  return layers;
}

export type StackReport = {
  plain: Uint8Array;
  packed: Uint8Array;
  restored: NoiseMap[];
  match: boolean;
};

export async function packStack(layers: NoiseMap[]): Promise<StackReport> {
  const plain = encodeStack(layers);
  const zipped = await gzip(plain);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(salt);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytesOf(zipped)));
  const packed = new Uint8Array(salt.length + iv.length + cipher.length);
  packed.set(salt, 0);
  packed.set(iv, salt.length);
  packed.set(cipher, salt.length + iv.length);
  const restored = await unpackStack(packed);
  const match =
    restored.length === layers.length &&
    restored.every((layer, i) => sameLayer(layer, layers[i])) &&
    stackByte(restored, 0n) === stackByte(layers, 0n) &&
    stackByte(restored, SPAN_200GB - 1n) === stackByte(layers, SPAN_200GB - 1n) &&
    Math.abs(stackFbm(12.5, 3.25, 8.75, restored) - stackFbm(12.5, 3.25, 8.75, layers)) < 1e-6;
  return { plain, packed, restored, match };
}

export async function unpackStack(packed: Uint8Array): Promise<NoiseMap[]> {
  if (packed.length < 16 + 12 + 16) throw new Error("Package is too short to decrypt");
  const salt = packed.slice(0, 16);
  const iv = packed.slice(16, 28);
  const cipher = packed.slice(28);
  const key = await deriveKey(salt);
  const zipped = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, bytesOf(cipher)));
  return decodeStack(await gunzip(zipped));
}

function sameLayer(a: NoiseMap, b: NoiseMap): boolean {
  const close = (x: number, y: number) => Math.abs(x - y) < 1e-5;
  return (
    a.seed === b.seed &&
    a.octaves === b.octaves &&
    a.grid === b.grid &&
    close(a.frequency, b.frequency) &&
    close(a.persistence, b.persistence) &&
    close(a.lacunarity, b.lacunarity) &&
    a.virtualBytes === b.virtualBytes
  );
}

export function stackFbm(x: number, y: number, z: number, layers: NoiseMap[]): number {
  if (layers.length === 0) return 0;
  let sum = 0;
  for (const layer of layers) sum += fbm3(x, y, z, layer);
  return sum / layers.length;
}

function sampleCheck(a: NoiseMap, b: NoiseMap): boolean {
  const pts: [number, number, number][] = [
    [0.2, 0.4, 0.6],
    [12.5, 3.25, 8.75],
    [400, 20, 900],
    [5900, 100, 1200],
  ];
  return pts.every(([x, y, z]) => Math.abs(fbm3(x, y, z, a) - fbm3(x, y, z, b)) < 1e-6);
}

export function bakeHeight(layers: NoiseMap[]): Float32Array {
  const map = layers[0];
  const n = map.grid;
  const out = new Float32Array(n * n);
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const u = x / (n - 1);
      const v = z / (n - 1);
      out[z * n + x] = stackFbm(u * 6, 0.35, v * 6, layers);
    }
  }
  return out;
}

export function bakeCavern(layers: NoiseMap[], limit = 4000): Float32Array {
  const step = 28;
  const pts: number[] = [];
  for (let z = 0; z < step && pts.length < limit * 3; z++) {
    for (let y = 0; y < step && pts.length < limit * 3; y++) {
      for (let x = 0; x < step && pts.length < limit * 3; x++) {
        const n = stackFbm(x * 0.18, y * 0.18, z * 0.18, layers);
        if (n > 0.62) pts.push(x / step, y / step, z / step);
      }
    }
  }
  return new Float32Array(pts);
}

export const SPAN_200GB = 200n * 1024n * 1024n * 1024n;

function mix32(a: number, b: number): number {
  let n = Math.imul(a ^ b, 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return (n ^ (n >>> 16)) >>> 0;
}

export function byteAt(seed: number, offset: bigint): number {
  if (offset < 0n || offset >= SPAN_200GB) throw new Error("Offset is outside the 200 GB span");
  const lo = Number(offset & 0xffffffffn);
  const hi = Number((offset >> 32n) & 0xffffffffn);
  return mix32(mix32(seed >>> 0, lo), hi) & 0xff;
}

const scratch = new DataView(new ArrayBuffer(4));

function f32bits(n: number): number {
  scratch.setFloat32(0, n, true);
  return scratch.getUint32(0, true);
}

function layerWord(map: NoiseMap, lo: number, hi: number): number {
  const params = mix32(map.octaves | (map.grid << 8), f32bits(map.frequency) ^ f32bits(map.persistence));
  return mix32(mix32((map.seed >>> 0) ^ params, lo), hi ^ f32bits(map.lacunarity));
}

export function stackByte(layers: NoiseMap[], offset: bigint): number {
  if (layers.length < 1 || layers.length > MAX_LAYERS) throw new Error("A stack is 1 to 8 maps");
  if (offset < 0n || offset >= SPAN_200GB) throw new Error("Offset is outside the 200 GB span");
  const lo = Number(offset & 0xffffffffn);
  const hi = Number((offset >> 32n) & 0xffffffffn);
  let n = 0;
  for (const layer of layers) n ^= layerWord(layer, lo, hi);
  return n & 0xff;
}

export function readStack(layers: NoiseMap[], offset: bigint, length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 1 || length > 1024 * 1024) {
    throw new Error("A generated window is 1 byte to 1 MB");
  }
  if (offset < 0n || offset + BigInt(length) > SPAN_200GB) throw new Error("Window runs past the 200 GB span");
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) out[i] = stackByte(layers, offset + BigInt(i));
  return out;
}

export function readWindow(seed: number, offset: bigint, length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 1 || length > 1024 * 1024) {
    throw new Error("A generated window is 1 byte to 1 MB");
  }
  if (offset < 0n || offset + BigInt(length) > SPAN_200GB) throw new Error("Window runs past the 200 GB span");
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) out[i] = byteAt(seed, offset + BigInt(i));
  return out;
}

export function generatePackage(layers: NoiseMap[], kind: "raw" | "svox", offset: bigint, count: number): Uint8Array {
  if (kind === "raw") return readStack(layers, offset, count);
  if (!Number.isInteger(count) || count < 1 || count > 4096) throw new Error("A voxel package is 1 to 4096 cells");
  const side = 5993;
  const voxels: Voxel[] = [];
  for (let i = 0; i < count; i++) {
    let at = (SPAN_200GB * BigInt(i)) / BigInt(count);
    if (at > SPAN_200GB - 6n) at = SPAN_200GB - 6n;
    const x = ((stackByte(layers, at) << 8) | stackByte(layers, at + 1n)) % side;
    const y = ((stackByte(layers, at + 2n) << 8) | stackByte(layers, at + 3n)) % side;
    const z = ((stackByte(layers, at + 4n) << 8) | stackByte(layers, at + 5n)) % side;
    voxels.push({ x, y, z, v: stackByte(layers, at) / 255 });
  }
  return encodeSvox(voxels);
}

export function edgeFor(bytes: number): number {
  if (bytes <= 0) return 0;
  return Math.round(Math.cbrt(bytes));
}
