import { foldValue, plane } from "@/lib/space";
import { HEX_RADIUS, hexValue, latticeNodes } from "@/lib/hex4";

export type RoofCell = {
  q: number;
  r: number;
  u: number;
  x: number;
  y: number;
  folded: number;
  h: number;
};

export type Roof = {
  w: number;
  radius: number;
  sheets: number;
  count: number;
  sliceAt: number;
  sliceLen: number;
  cells: RoofCell[];
};

export type RoofExports = {
  memory: WebAssembly.Memory;
  roof_len: (w: number) => number;
  roof_ptr: () => number;
  field_len?: (w: number) => number;
  field_ptr?: () => number;
  ladder_len?: (w: number) => number;
  ladder_ptr?: () => number;
  join_ptr?: (q: number, r: number, u: number, n: number) => number;
  chain_ptr?: (q: number, r: number) => number;
  cellmap_len?: (w: number) => number;
  cellmap_ptr?: () => number;
};

let roofModule: Promise<RoofExports> | null = null;

export function loadRoof(): Promise<RoofExports> {
  if (!roofModule) {
    roofModule = fetch("/space.wasm")
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.arrayBuffer();
      })
      .then((bytes) => WebAssembly.instantiate(bytes))
      .then((result) => {
        const exports = result.instance.exports as Partial<RoofExports> & {
          field_len?: (w: number) => number;
          field_ptr?: () => number;
        };
        if (typeof exports.roof_len !== "function" || typeof exports.roof_ptr !== "function" || !exports.memory) {
          throw new Error("space.wasm has no ROOF export");
        }
        return exports as RoofExports;
      });
  }
  return roofModule;
}

export function localRoof(w: number): Roof {
  const nodes = latticeNodes();
  const cells = nodes.map((node) => {
    const p = plane(node.q, node.r);
    const h = hexValue(node, w);
    return {
      q: node.q,
      r: node.r,
      u: node.u,
      x: p.x,
      y: p.y,
      folded: foldValue(node.u * 2.4, h, w),
      h,
    };
  });
  const sliceAt = nodes.findIndex((node) => node.u === 0);
  return {
    w,
    radius: HEX_RADIUS,
    sheets: 3,
    count: cells.length,
    sliceAt,
    sliceLen: nodes.filter((node) => node.u === 0).length,
    cells,
  };
}

export function parseRoof(bytes: Uint8Array): Roof {
  if (bytes.length < 28 || bytes[0] !== 0x52 || bytes[1] !== 0x4f || bytes[2] !== 0x4f || bytes[3] !== 0x46) {
    throw new Error("Not a ROOF buffer");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(16, true);
  const cells: RoofCell[] = [];
  for (let i = 0; i < count; i += 1) {
    const rec = 28 + i * 40;
    if (rec + 40 > bytes.length) break;
    cells.push({
      q: view.getInt16(rec, true),
      r: view.getInt16(rec + 2, true),
      u: view.getInt16(rec + 4, true),
      x: view.getFloat64(rec + 8, true),
      y: view.getFloat64(rec + 16, true),
      folded: view.getFloat64(rec + 24, true),
      h: view.getFloat64(rec + 32, true),
    });
  }
  if (cells.length === 0) throw new Error("ROOF has no cells");
  return {
    w: view.getFloat64(8, true),
    radius: bytes[5] ?? 0,
    sheets: bytes[6] ?? 0,
    count: cells.length,
    sliceAt: view.getUint32(20, true),
    sliceLen: view.getUint32(24, true),
    cells,
  };
}

export function fieldFrameBytes(count: number): number {
  return 16 + count * 32;
}

export function ladderBytes(): number {
  return LADDER_BYTES;
}

export function readField(wasm: RoofExports, w: number): Roof {
  if (typeof wasm.field_len !== "function" || typeof wasm.field_ptr !== "function") {
    throw new Error("space.wasm has no FLD1 export");
  }
  const len = wasm.field_len(w);
  const ptr = wasm.field_ptr();
  const bytes = new Uint8Array(len);
  bytes.set(new Uint8Array(wasm.memory.buffer, ptr, len));
  if (bytes.length < 16 || bytes[0] !== 0x46 || bytes[1] !== 0x4c || bytes[2] !== 0x44 || bytes[3] !== 0x31) {
    throw new Error("Not an FLD1 buffer");
  }
  const view = new DataView(bytes.buffer);
  const count = view.getUint32(12, true);
  const nodes = latticeNodes();
  if (count !== nodes.length || fieldFrameBytes(count) !== bytes.length) throw new Error("FLD1 does not match this disk");
  const cells: RoofCell[] = [];
  for (let i = 0; i < count; i += 1) {
    const rec = 16 + i * 32;
    const node = nodes[i]!;
    cells.push({
      q: node.q,
      r: node.r,
      u: node.u,
      x: view.getFloat64(rec, true),
      y: view.getFloat64(rec + 8, true),
      folded: view.getFloat64(rec + 16, true),
      h: view.getFloat64(rec + 24, true),
    });
  }
  const sliceAt = nodes.findIndex((node) => node.u === 0);
  return {
    w: view.getFloat64(4, true),
    radius: HEX_RADIUS,
    sheets: 3,
    count: cells.length,
    sliceAt,
    sliceLen: nodes.filter((node) => node.u === 0).length,
    cells,
  };
}

export function readRoof(wasm: RoofExports, w: number): Roof {
  const len = wasm.roof_len(w);
  const ptr = wasm.roof_ptr();
  const copy = new Uint8Array(len);
  copy.set(new Uint8Array(wasm.memory.buffer, ptr, len));
  return parseRoof(copy);
}

export type Ladder = {
  w: number;
  radius: number;
  pitch: number;
  cell: RoofCell[];
  slice: RoofCell[];
  sheet: RoofCell[];
  sectors: RoofCell[][];
};

const LADDER_CELL = 1;
const LADDER_SLICE = 169;
const LADDER_SHEET = 507;
const LADDER_SECTORS = 3;
const LADDER_SECTOR_CELLS = 169;
const LADDER_BYTES = 44 + (LADDER_CELL + LADDER_SLICE + LADDER_SHEET + LADDER_SECTORS * LADDER_SECTOR_CELLS) * 32;

function ladderCell(view: DataView, rec: number): RoofCell {
  return {
    q: view.getInt16(rec, true),
    r: view.getInt16(rec + 2, true),
    u: view.getInt16(rec + 4, true),
    x: view.getFloat64(rec + 8, true),
    y: view.getFloat64(rec + 16, true),
    folded: 0,
    h: view.getFloat64(rec + 24, true),
  };
}

export function parseLadder(bytes: Uint8Array): Ladder {
  if (
    bytes.length !== LADDER_BYTES ||
    bytes[0] !== 0x4c ||
    bytes[1] !== 0x41 ||
    bytes[2] !== 0x44 ||
    bytes[3] !== 0x31
  ) {
    throw new Error("Not a ladder");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const cellCount = view.getUint32(16, true);
  const sliceCount = view.getUint32(20, true);
  const sheetCount = view.getUint32(24, true);
  const sectorCount = view.getUint32(28, true);
  const sectorCells = view.getUint32(32, true);
  if (
    cellCount !== LADDER_CELL ||
    sliceCount !== LADDER_SLICE ||
    sheetCount !== LADDER_SHEET ||
    sectorCount !== LADDER_SECTORS ||
    sectorCells !== LADDER_SECTOR_CELLS
  ) {
    throw new Error("Not a ladder");
  }
  const take = (start: number, count: number): RoofCell[] => {
    const out: RoofCell[] = [];
    for (let i = 0; i < count; i += 1) out.push(ladderCell(view, 44 + (start + i) * 32));
    return out;
  };
  const cell = take(0, cellCount);
  const slice = take(cellCount, sliceCount);
  const sheetAt = cellCount + sliceCount;
  const sheet = take(sheetAt, sheetCount);
  const sectors: RoofCell[][] = [];
  let at = sheetAt + sheetCount;
  for (let s = 0; s < sectorCount; s += 1) {
    sectors.push(take(at, sectorCells));
    at += sectorCells;
  }
  return {
    w: view.getFloat64(8, true),
    radius: bytes[5] ?? 0,
    pitch: view.getFloat64(36, true),
    cell,
    slice,
    sheet,
    sectors,
  };
}

export function readLadder(wasm: RoofExports, w: number): Ladder {
  if (typeof wasm.ladder_len !== "function" || typeof wasm.ladder_ptr !== "function") {
    throw new Error("space.wasm has no ladder export");
  }
  const len = wasm.ladder_len(w);
  const ptr = wasm.ladder_ptr();
  const copy = new Uint8Array(len);
  copy.set(new Uint8Array(wasm.memory.buffer, ptr, len));
  return parseLadder(copy);
}

export type CellJoin = { ax: number; ay: number; bx: number; by: number };

export type CellChain = { x: number; y: number; u: [number, number, number] };

export function readChain(wasm: RoofExports, q: number, r: number): CellChain {
  if (typeof wasm.chain_ptr !== "function") throw new Error("space.wasm has no chain export");
  const ptr = wasm.chain_ptr(q, r);
  const view = new DataView(wasm.memory.buffer, ptr, 40);
  return {
    x: view.getFloat64(0, true),
    y: view.getFloat64(8, true),
    u: [view.getFloat64(16, true), view.getFloat64(24, true), view.getFloat64(32, true)],
  };
}

export function readJoin(wasm: RoofExports, q: number, r: number, u: number, n: number): CellJoin {
  if (typeof wasm.join_ptr !== "function") throw new Error("space.wasm has no join export");
  const ptr = wasm.join_ptr(q, r, u, n);
  const view = new DataView(wasm.memory.buffer, ptr, 32);
  return {
    ax: view.getFloat64(0, true),
    ay: view.getFloat64(8, true),
    bx: view.getFloat64(16, true),
    by: view.getFloat64(24, true),
  };
}

export type MapPoint = { q: number; r: number; u: number; k: number; h: number; x: number; y: number; depth: number };

export type CellMap = { count: number; pitch: number; yaw: number; points: MapPoint[] };

export function parseCellMap(bytes: Uint8Array): CellMap {
  if (bytes.length < 24 || bytes[0] !== 0x43 || bytes[1] !== 0x45 || bytes[2] !== 0x4c || bytes[3] !== 0x31) {
    throw new Error("Not a cell map");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(4, true);
  if (count !== 18 || bytes.length !== 24 + count * 40) throw new Error("Not a cell map");
  const points: MapPoint[] = [];
  for (let i = 0; i < count; i += 1) {
    const rec = 24 + i * 40;
    points.push({
      q: view.getInt16(rec, true),
      r: view.getInt16(rec + 2, true),
      u: view.getInt16(rec + 4, true),
      k: view.getInt16(rec + 6, true),
      h: view.getFloat64(rec + 8, true),
      x: view.getFloat64(rec + 16, true),
      y: view.getFloat64(rec + 24, true),
      depth: view.getFloat64(rec + 32, true),
    });
  }
  return { count, pitch: view.getFloat64(8, true), yaw: view.getFloat64(16, true), points };
}

export function readCellMap(wasm: RoofExports, w: number): CellMap {
  if (typeof wasm.cellmap_len !== "function" || typeof wasm.cellmap_ptr !== "function") {
    throw new Error("space.wasm has no cell map");
  }
  const len = wasm.cellmap_len(w);
  const ptr = wasm.cellmap_ptr();
  const copy = new Uint8Array(len);
  copy.set(new Uint8Array(wasm.memory.buffer, ptr, len));
  return parseCellMap(copy);
}
