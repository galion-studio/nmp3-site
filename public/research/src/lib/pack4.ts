import { CUBE_SEED, noise4 } from "@/lib/hex4";

/** Measured on this build machine: Xeon Platinum 8481C, 2 cores. */
export const HOST = {
  model: "Intel Xeon Platinum 8481C",
  cores: 2,
  l1d: 48 * 1024,
  l2: 2 * 1024 * 1024,
  l3: 110_100_480,
  ram: 4_120_895_488,
  avx512: 64,
} as const;

/** Largest side where side^4 uint8 bytes still fit in L3. 103^4 does not. */
export const SIDE = 102;
export const NEXT_SIDE = 103;
export const PACK_BYTES = SIDE ** 4;
export const NEXT_BYTES = NEXT_SIDE ** 4;
export const ADDRESS_LIMIT_BYTES = 256 ** 4;
export const SEED = CUBE_SEED;
export const FREQUENCY = 0.5;
export const OCTAVES = 1;
export const PLANES_PER_TICK = 8;

export type PackSnap = {
  buffer: Uint8Array | null;
  planes: number;
  error: string | null;
};

const EMPTY: PackSnap = { buffer: null, planes: 0, error: null };
let snap: PackSnap = EMPTY;
let started = false;
const listeners = new Set<() => void>();

export function packBytes(planes: number): number {
  return planes * SIDE * SIDE;
}

export function subscribePack(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPack(): PackSnap {
  return snap;
}

export function getPackServer(): PackSnap {
  return EMPTY;
}

function emit(next: PackSnap) {
  snap = next;
  for (const listener of listeners) listener();
}

export function planeIndex(z: number, w: number): number {
  return w * SIDE + z;
}

export function planeReady(planes: number, z: number, w: number): boolean {
  return planes > planeIndex(z, w);
}

export function fillPlanes(buf: Uint8Array, fromPlane: number, count: number): number {
  const total = SIDE * SIDE;
  const end = Math.min(total, fromPlane + count);
  for (let plane = fromPlane; plane < end; plane += 1) {
    const w = Math.floor(plane / SIDE);
    const z = plane - w * SIDE;
    let i = plane * SIDE * SIDE;
    const zz = z * FREQUENCY;
    const ww = w * FREQUENCY;
    for (let y = 0; y < SIDE; y += 1) {
      const yy = y * FREQUENCY;
      for (let x = 0; x < SIDE; x += 1) {
        const n = noise4(x * FREQUENCY, yy, zz, ww, SEED);
        buf[i] = n <= 0 ? 0 : n >= 1 ? 255 : (n * 256) | 0;
        i += 1;
      }
    }
  }
  return end;
}

export function startPack(): void {
  if (started) return;
  started = true;
  let buffer: Uint8Array;
  try {
    buffer = new Uint8Array(PACK_BYTES);
  } catch {
    emit({ buffer: null, planes: 0, error: "This browser could not allocate the pack" });
    return;
  }
  emit({ buffer, planes: 0, error: null });
  const step = () => {
    const current = snap;
    if (!current.buffer || current.planes >= SIDE * SIDE) return;
    const planes = fillPlanes(current.buffer, current.planes, PLANES_PER_TICK);
    emit({ buffer: current.buffer, planes, error: null });
    if (planes < SIDE * SIDE) setTimeout(step, 0);
  };
  setTimeout(step, 0);
}

export function releaseHeader(): Uint8Array {
  const bytes = new Uint8Array(32);
  const view = new DataView(bytes.buffer);
  bytes.set([0x50, 0x34, 0x44, 0x31]);
  view.setUint16(4, SIDE, true);
  view.setUint32(8, HOST.l3, true);
  view.setUint32(12, PACK_BYTES, true);
  view.setUint32(16, SEED >>> 0, true);
  view.setFloat32(20, FREQUENCY, true);
  view.setUint16(24, OCTAVES, true);
  return bytes;
}

export function planeBytes(buf: Uint8Array, z: number, w: number): Uint8Array {
  const start = planeIndex(z, w) * SIDE * SIDE;
  return buf.slice(start, start + SIDE * SIDE);
}

export function downloadBytes(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([new Uint8Array(bytes)]);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
