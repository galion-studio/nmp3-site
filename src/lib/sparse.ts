export type Voxel = { x: number; y: number; z: number; v: number };

const MAGIC = [0x53, 0x56, 0x4f, 0x58]; // SVOX
const HEADER = 12;
const RECORD = 16;

export function keyOf(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export function sparseFileBytes(count: number): number {
  return HEADER + count * RECORD;
}

export function boxSize(voxels: Voxel[]): { nx: number; ny: number; nz: number } | null {
  if (voxels.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const p of voxels) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    minZ = Math.min(minZ, p.z);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
    maxZ = Math.max(maxZ, p.z);
  }
  return { nx: maxX - minX + 1, ny: maxY - minY + 1, nz: maxZ - minZ + 1 };
}

export function originBox(voxels: Voxel[]): { nx: number; ny: number; nz: number } | null {
  if (voxels.length === 0) return null;
  if (voxels.some((p) => p.x < 0 || p.y < 0 || p.z < 0)) return null;
  let maxX = 0;
  let maxY = 0;
  let maxZ = 0;
  for (const p of voxels) {
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
    maxZ = Math.max(maxZ, p.z);
  }
  return { nx: maxX + 1, ny: maxY + 1, nz: maxZ + 1 };
}

export function denseBytes(nx: number, ny: number, nz: number, bytesPerCell: number): bigint {
  return BigInt(nx) * BigInt(ny) * BigInt(nz) * BigInt(bytesPerCell);
}

export function linearOffset(x: number, y: number, z: number, nx: number, ny: number): bigint {
  return BigInt(x) + BigInt(y) * BigInt(nx) + BigInt(z) * BigInt(nx) * BigInt(ny);
}

const U32_MAX = 4294967295n;

export function exceedsU32(n: bigint): boolean {
  return n > U32_MAX;
}

export function formatBytes(n: bigint): string {
  const exact = `${n.toLocaleString("en-US")} B`;
  if (n < 1024n) return exact;
  const units = ["KiB", "MiB", "GiB", "TiB", "PiB"];
  let whole = n;
  let rem = 0n;
  let i = -1;
  while (whole >= 1024n && i < units.length - 1) {
    rem = whole % 1024n;
    whole /= 1024n;
    i++;
  }
  const shown = Number(whole) + Number(rem) / 1024;
  return `${shown.toFixed(2)} ${units[i]} · ${exact}`;
}

export function quantizeUnit(v: number): { byte: number; back: number } | null {
  if (!Number.isFinite(v) || v < 0 || v > 1) return null;
  const byte = Math.round(v * 255);
  return { byte, back: byte / 255 };
}

export function encodeSvox(voxels: Voxel[]): Uint8Array {
  const out = new Uint8Array(sparseFileBytes(voxels.length));
  out.set(MAGIC, 0);
  out[4] = 1;
  const view = new DataView(out.buffer);
  view.setUint32(8, voxels.length, true);
  voxels.forEach((p, i) => {
    const at = HEADER + i * RECORD;
    view.setInt32(at, p.x, true);
    view.setInt32(at + 4, p.y, true);
    view.setInt32(at + 8, p.z, true);
    view.setFloat32(at + 12, Math.fround(p.v), true);
  });
  return out;
}

export function decodeSvox(bytes: Uint8Array): Voxel[] {
  if (bytes.length < HEADER || bytes[0] !== MAGIC[0] || bytes[1] !== MAGIC[1] || bytes[2] !== MAGIC[2] || bytes[3] !== MAGIC[3]) {
    throw new Error("Not an SVOX file");
  }
  if (bytes[4] !== 1) throw new Error("Unsupported SVOX version");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(8, true);
  if (bytes.length !== sparseFileBytes(count)) throw new Error("SVOX length does not match the count");
  const voxels: Voxel[] = [];
  for (let i = 0; i < count; i++) {
    const at = HEADER + i * RECORD;
    voxels.push({
      x: view.getInt32(at, true),
      y: view.getInt32(at + 4, true),
      z: view.getInt32(at + 8, true),
      v: view.getFloat32(at + 12, true),
    });
  }
  return voxels;
}

export function encodeJson(voxels: Voxel[]): string {
  return JSON.stringify({ format: "svox-json", version: 1, voxels });
}

export function decodeJson(text: string): Voxel[] {
  const parsed = JSON.parse(text) as { voxels?: Voxel[] };
  if (!Array.isArray(parsed.voxels)) throw new Error("JSON has no voxels array");
  return parsed.voxels.map((p) => {
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || !Number.isInteger(p.z) || !Number.isFinite(p.v)) {
      throw new Error("A voxel is not an integer coordinate plus a finite value");
    }
    return { x: p.x, y: p.y, z: p.z, v: p.v };
  });
}
