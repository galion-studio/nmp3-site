import { axial } from "@/lib/geom";

export type HexNode = { q: number; r: number; u: number };

export const HEX_RADIUS = 7;
export const CUBE_SEED = 0x4b4b_5233;

export const HEX_NOISE_MAP = {
  frequency: 0.5,
  octaves: 1,
  grid: HEX_RADIUS * 2 + 1,
} as const;

const SHEETS = [-1, 0, 1] as const;

export function sheetCells(radius: number): number {
  return 3 * radius * (radius + 1) + 1;
}

export function codeCells(radius: number): number {
  return sheetCells(radius) * 3;
}

export function radiusForBytes(bytes: number): number {
  if (!Number.isInteger(bytes) || bytes < 0) throw new Error("Size is not a byte count");
  let n = 0;
  while (codeCells(n) < bytes) n += 1;
  return n;
}

export function writeCellCode(bytes: Uint8Array): Uint8Array {
  const radius = radiusForBytes(bytes.length);
  const count = codeCells(radius);
  const out = new Uint8Array(12 + count);
  out.set([0x48, 0x58, 0x33, 0x43], 0);
  const view = new DataView(out.buffer);
  view.setUint16(4, radius, true);
  out[6] = 3;
  view.setUint32(8, bytes.length, true);
  out.set(bytes, 12);
  return out;
}

export function readCellCode(file: Uint8Array): Uint8Array {
  if (file.length < 12 || file[0] !== 0x48 || file[1] !== 0x58 || file[2] !== 0x33 || file[3] !== 0x43) {
    throw new Error("Not a hex cell code");
  }
  if (file[6] !== 3) throw new Error("Cell code is not three sheets");
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const radius = view.getUint16(4, true);
  const length = view.getUint32(8, true);
  const count = codeCells(radius);
  if (12 + count !== file.length || length > count || radiusForBytes(length) !== radius) {
    throw new Error("Cell code does not match its disk");
  }
  return file.slice(12, 12 + length);
}

export function hexDisk(radius: number): { q: number; r: number }[] {
  const cells: { q: number; r: number }[] = [];
  for (let q = -radius; q <= radius; q += 1) {
    const r0 = Math.max(-radius, -q - radius);
    const r1 = Math.min(radius, -q + radius);
    for (let r = r0; r <= r1; r += 1) cells.push({ q, r });
  }
  return cells;
}

export function latticeNodes(): HexNode[] {
  const disk = hexDisk(HEX_RADIUS);
  const out: HexNode[] = [];
  for (const u of SHEETS) {
    for (const cell of disk) out.push({ q: cell.q, r: cell.r, u });
  }
  return out;
}

function imul(a: number, b: number): number {
  return Math.imul(a, b) >>> 0;
}

function corner(ix: number, iy: number, iz: number, iw: number, seed: number): number {
  let n =
    (imul(ix, 374_761_393) ^
      imul(iy, 668_265_263) ^
      imul(iz, 1_440_671_489) ^
      imul(iw, 2_146_121_005) ^
      (seed >>> 0)) >>>
    0;
  n = imul(n ^ (n >>> 13), 1_274_126_177);
  n = (n ^ (n >>> 16)) >>> 0;
  return n / 4_294_967_296;
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function noise4(x: number, y: number, z: number, w: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const w0 = Math.floor(w);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const fz = fade(z - z0);
  const fw = fade(w - w0);
  const slice = (dz: number, dw: number) =>
    lerp(
      lerp(corner(x0, y0, z0 + dz, w0 + dw, seed), corner(x0 + 1, y0, z0 + dz, w0 + dw, seed), fx),
      lerp(corner(x0, y0 + 1, z0 + dz, w0 + dw, seed), corner(x0 + 1, y0 + 1, z0 + dz, w0 + dw, seed), fx),
      fy,
    );
  return lerp(lerp(slice(0, 0), slice(1, 0), fz), lerp(slice(0, 1), slice(1, 1), fz), fw);
}

export function hexValue(node: HexNode, w: number): number {
  const f = HEX_NOISE_MAP.frequency;
  return noise4(node.q * f, node.r * f, node.u * f, w * f, CUBE_SEED);
}

export function hexByte(node: HexNode, w: number): number {
  const t = hexValue(node, w);
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.round(u * 255);
}

export function mapPoint(node: HexNode): { x: number; y: number } {
  const plane = axial(node.q, node.r);
  return { x: plane.x + node.u * 14, y: plane.y };
}

const STEPS: [number, number][] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

export function encodeHexNoiseMap(w: number): Uint8Array {
  const nodes = latticeNodes();
  const out = new Uint8Array(24 + nodes.length);
  out.set([0x48, 0x58, 0x4e, 0x4d], 0);
  const view = new DataView(out.buffer);
  view.setUint32(4, CUBE_SEED, true);
  view.setFloat64(8, HEX_NOISE_MAP.frequency, true);
  view.setFloat32(16, w, true);
  view.setUint16(20, nodes.length, true);
  out[22] = HEX_RADIUS;
  out[23] = SHEETS.length;
  nodes.forEach((node, i) => {
    out[24 + i] = hexByte(node, w);
  });
  return out;
}

function readMap(bytes: Uint8Array, w: number): number {
  const nodes = latticeNodes();
  if (bytes.length !== 24 + nodes.length) return nodes.length;
  if (bytes[0] !== 0x48 || bytes[1] !== 0x58 || bytes[2] !== 0x4e || bytes[3] !== 0x4d) return nodes.length;
  let mismatches = 0;
  nodes.forEach((node, i) => {
    if (bytes[24 + i] !== hexByte(node, w)) mismatches += 1;
  });
  return mismatches;
}

export type HexProof = {
  sheetCells: number;
  nodes: number;
  planeDegree: number;
  edgeMin: number;
  edgeMax: number;
  saved: number;
  mismatches: number;
};

export function hexProof(w: number): HexProof {
  const disk = hexDisk(HEX_RADIUS);
  const edges = STEPS.map(([q, r]) => {
    const p = axial(q, r);
    return Math.hypot(p.x, p.y);
  });
  const saved = encodeHexNoiseMap(w);
  return {
    sheetCells: disk.length,
    nodes: latticeNodes().length,
    planeDegree: STEPS.filter(([q, r]) => disk.some((cell) => cell.q === q && cell.r === r)).length,
    edgeMin: Math.min(...edges),
    edgeMax: Math.max(...edges),
    saved: saved.length,
    mismatches: readMap(saved, w),
  };
}
