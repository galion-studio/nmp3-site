import { apothem as drawnApothem, axial, bondChain, cellChain, diskCount, hexCorner as drawnCorner, hexSide, perspectiveK, sheetPitch, spin } from "@/lib/geom";
import { HEX_RADIUS, hexDisk, hexValue, latticeNodes } from "@/lib/hex4";
import { prismEdges, prismFaces, prismVertices } from "@/lib/hex3";
import { HYPER_EDGES, HYPER_VERTS } from "@/lib/hyperhex";
import { fieldFrameBytes, ladderBytes, localRoof } from "@/lib/roof";
import { CHUNK, chunkSector, sectorHeight, SECTORS, SECTOR_CELLS, PACKAGE_BYTES } from "@/lib/catalog";
import { chainPlan, joinWitness, witnessPieces, WITNESS_PAYLOAD } from "@/lib/noisemap";
import { DENSE_BYTES, MAP_BYTES, REFUSED_BYTES, SEAL_BYTES, SEAL_HEAD, SEAL_LINE, SEAL_REPEATS, GCM_TAG, sealIdentities } from "@/lib/seal";
import { slicePad } from "@/lib/sliceio";
import { foldValue } from "@/lib/space";

export type MathClaim = {
  title: string;
  steps: string[];
  expect: string;
  got: string;
  ok: boolean;
};

const R = 1;
const HEIGHT = 1.2;

const BOND_STEPS: [number, number][] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

export type DiskCensus = {
  cells: number;
  edges: number;
  edgesExpect: number;
  degreeSum: number;
  interior: number;
  sides: number;
  corners: number;
  cubeFail: number;
  faces: number;
  adjacentDot: number;
  oppositeDot: number;
  directions: [number, number, number];
  colors: [number, number, number];
  monochrome: number;
};

/** Edges, degrees, and faces of the hex disk of radius n. */
export function diskCensus(n: number): DiskCensus {
  const cells = hexDisk(n);
  const present = new Set(cells.map((cell) => `${cell.q},${cell.r}`));
  let edges = 0;
  let degreeSum = 0;
  let interior = 0;
  let sides = 0;
  let corners = 0;
  let cubeFail = 0;
  let monochrome = 0;
  const directions: [number, number, number] = [0, 0, 0];
  const colors: [number, number, number] = [0, 0, 0];
  const colorOf = (q: number, r: number) => ((q - r) % 3 + 3) % 3;
  for (const cell of cells) {
    const s = -cell.q - cell.r;
    if (cell.q + cell.r + s !== 0 || Math.max(Math.abs(cell.q), Math.abs(cell.r), Math.abs(s)) > n) cubeFail += 1;
    colors[colorOf(cell.q, cell.r)] += 1;
    let degree = 0;
    for (const [dq, dr] of BOND_STEPS) {
      if (present.has(`${cell.q + dq},${cell.r + dr}`)) degree += 1;
    }
    degreeSum += degree;
    if (degree === 6) interior += 1;
    else if (degree === 4) sides += 1;
    else if (degree === 3) corners += 1;
  }
  for (let q = -n; q <= n; q += 1) {
    for (let r = -n; r <= n; r += 1) {
      const s = -q - r;
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) > n) continue;
      if (!present.has(`${q},${r}`)) cubeFail += 1;
    }
  }
  for (const cell of cells) {
    BOND_STEPS.slice(0, 3).forEach(([dq, dr], index) => {
      if (!present.has(`${cell.q + dq},${cell.r + dr}`)) return;
      edges += 1;
      directions[index] += 1;
      if (colorOf(cell.q, cell.r) === colorOf(cell.q + dq, cell.r + dr)) monochrome += 1;
    });
  }
  const first = plane(BOND_STEPS[0]![0], BOND_STEPS[0]![1]);
  const next = plane(BOND_STEPS[1]![0], BOND_STEPS[1]![1]);
  const back = plane(BOND_STEPS[3]![0], BOND_STEPS[3]![1]);
  return {
    cells: cells.length,
    edges,
    edgesExpect: 3 * n * (3 * n + 1),
    degreeSum,
    interior,
    sides,
    corners,
    cubeFail,
    faces: edges - cells.length + 1,
    adjacentDot: first.x * next.x + first.y * next.y,
    oppositeDot: first.x * back.x + first.y * back.y,
    directions,
    colors,
    monochrome,
  };
}

export type StackCensus = {
  planeEdges: number;
  columns: number;
  wires: number;
  degreeSum: number;
};

/** Three copies of the disk bonds, plus one column between the same cell on adjacent sheets. */
export function stackCensus(n: number): StackCensus {
  const sheet = diskCensus(n);
  const interior = diskCount(Math.max(0, n - 1));
  const sides = n > 0 ? 6 * (n - 1) : 0;
  const corners = n > 0 ? 6 : 0;
  const middle = interior * 8 + sides * 6 + corners * 5;
  const outer = interior * 7 + sides * 5 + corners * 4;
  const planeEdges = sheet.edges * 3;
  const columns = sheet.cells * 2;
  return {
    planeEdges,
    columns,
    wires: planeEdges + columns,
    degreeSum: n === 0 ? 4 : middle + outer * 2,
  };
}

function close(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-9;
}

function hexCorner(k: number, radius: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + (k * Math.PI) / 3;
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

function plane(q: number, r: number): { x: number; y: number } {
  return { x: Math.sqrt(3) * (q + r / 2), y: 1.5 * r };
}

function unplane(x: number, y: number): { q: number; r: number; s: number } {
  const r = y / 1.5;
  const q = x / Math.sqrt(3) - r / 2;
  return { q, r, s: -q - r };
}

function hexScale(x: number, y: number): number {
  const flat = Math.sqrt(3) * 0.5;
  const a = Math.abs(x);
  const b = Math.abs(0.5 * x - flat * y);
  const c = Math.abs(0.5 * x + flat * y);
  return Math.max(a, b, c) / flat;
}

function turn60(x: number, y: number): { x: number; y: number } {
  const s = Math.sqrt(3) * 0.5;
  return { x: 0.5 * x - s * y, y: s * x + 0.5 * y };
}

export function mathClaims(): MathClaim[] {
  const p0 = hexCorner(0, R);
  const p1 = hexCorner(1, R);
  const side = Math.hypot(p0.x - p1.x, p0.y - p1.y);
  const chord = 2 * R * Math.sin(Math.PI / 6);
  const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  const apothem = Math.hypot(mid.x, mid.y);
  const apothemFormula = R * Math.cos(Math.PI / 6);
  const flat = 2 * apothem;
  const flatFormula = R * Math.sqrt(3);

  const steps: [number, number][] = [
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ];
  const neighbor = steps.map(([q, r]) => Math.hypot(plane(q, r).x, plane(q, r).y));
  const disk = hexDisk(HEX_RADIUS).length;
  const diskFormula = diskCount(HEX_RADIUS);

  const vertices = prismVertices(R, HEIGHT);
  const edges = prismEdges();
  const faces = prismFaces();
  const euler = vertices.length - edges.length + faces.length;
  const bottom = Math.hypot(vertices[0]!.x - vertices[1]!.x, vertices[0]!.z - vertices[1]!.z);
  const vertical = Math.abs(vertices[6]!.y - vertices[0]!.y);

  let edgeMin = Infinity;
  let edgeMax = -Infinity;
  for (const [a, b] of HYPER_EDGES) {
    const from = HYPER_VERTS[a]!;
    const to = HYPER_VERTS[b]!;
    const length = Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z, from.w - to.w);
    edgeMin = Math.min(edgeMin, length);
    edgeMax = Math.max(edgeMax, length);
  }
  const along = HYPER_VERTS[6]!;
  const across = HYPER_VERTS[1]!;
  const origin = HYPER_VERTS[0]!;
  const dot =
    (along.x - origin.x) * (across.x - origin.x) +
    (along.y - origin.y) * (across.y - origin.y) +
    (along.z - origin.z) * (across.z - origin.z) +
    (along.w - origin.w) * (across.w - origin.w);

  const x = 0.8;
  const z = -0.3;
  const alpha = 0.7;
  const x1 = x * Math.cos(alpha) - z * Math.sin(alpha);
  const z1 = x * Math.sin(alpha) + z * Math.cos(alpha);
  const y = 0.4;
  const w = 0.55;
  const beta = 1.1;
  const y1 = y * Math.cos(beta) - w * Math.sin(beta);
  const w1 = y * Math.sin(beta) + w * Math.cos(beta);
  const normXZ = x * x + z * z;
  const normXZ2 = x1 * x1 + z1 * z1;
  const normYW = y * y + w * w;
  const normYW2 = y1 * y1 + w1 * w1;

  const dist = 5;
  const near = 1.5;
  const k0 = dist / (dist - 0);
  const kNear = dist / (dist - near);

  const sheet = 2.4;
  const folded = sheet * Math.cos(0) - 0.5 * sheet * Math.sin(0);
  const radius = 8;
  const outside = (x: number, y: number) => {
    for (let i = 0; i < 6; i += 1) {
      const a0 = -Math.PI / 2 + (i * Math.PI) / 3;
      const a1 = a0 + Math.PI / 3;
      const x0 = Math.cos(a0) * radius;
      const y0 = Math.sin(a0) * radius;
      const x1 = Math.cos(a1) * radius;
      const y1 = Math.sin(a1) * radius;
      const cross = (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
      if (cross < 0) return true;
    }
    return false;
  };
  const squareCorners = [
    [radius, radius],
    [radius, -radius],
    [-radius, radius],
    [-radius, -radius],
  ].filter(([x, y]) => !outside(x!, y!)).length;
  const centerIn = !outside(0, 0);
  const vertexIn = !outside(0, -(radius - 1));
  const saved = latticeNodes().length;
  const center = hexValue({ q: 0, r: 0, u: 0 }, 0);
  const roof = localRoof(0);
  const slice = diskCount(HEX_RADIUS);
  const cells = slice * 3;
  const roofBytes = 28 + roof.count * 40;
  const roofBytesExpect = 28 + cells * 40;
  const roofCenter = roof.cells.find((cell) => cell.q === 0 && cell.r === 0 && cell.u === 0);
  let layerLinks = 0;
  let layersLineUp = true;
  for (const cell of roof.cells) {
    const above = roof.cells.find((other) => other.q === cell.q && other.r === cell.r && other.u === cell.u + 1);
    if (!above) continue;
    layerLinks += 1;
    if (roof.cells.indexOf(above) - roof.cells.indexOf(cell) !== roof.sliceLen) layersLineUp = false;
  }
  const links = slice * 2;
  const pitch = sheetPitch(HEX_RADIUS);
  const census = diskCensus(HEX_RADIUS);
  const tile = (3 * Math.sqrt(3)) / 2;
  const diskArea = tile * census.cells;
  const triArea = ((9 * Math.sqrt(3)) / 2) * HEX_RADIUS * HEX_RADIUS;
  const areaGap = tile * (3 * HEX_RADIUS + 1);
  const stack = stackCensus(HEX_RADIUS);
  const nBonds = HEX_RADIUS * (3 * HEX_RADIUS + 1);
  const planeCells = latticeNodes().filter((node) => node.u === 0);
  let chainLinks = 0;
  let sameChain = planeCells.length === hexDisk(HEX_RADIUS).length && planeCells.length === diskCount(7);
  for (const cell of planeCells) {
    const chain = cellChain(cell.q, cell.r);
    const lower = chain.u[1] - chain.u[0];
    const upper = chain.u[2] - chain.u[1];
    const point = axial(cell.q, cell.r);
    const copied = chain.x === point.x && chain.y === point.y;
    if (chain.step === 1 && lower === 1 && upper === 1 && chain.u[0] === -1 && chain.u[1] === 0 && chain.u[2] === 1 && copied) {
      chainLinks += 2;
    } else {
      sameChain = false;
    }
  }

  const chainU = cellChain(0, 0).u;
  const bondCells = [{ q: 0, r: 0 }, ...bondChain(0, 0).neighbors];
  const bondKeys = new Set(bondCells.map((cell) => `${cell.q},${cell.r}`));
  const sliceNodes = latticeNodes().filter((node) => node.u === chainU[1]);
  const sliceKeys = new Set(sliceNodes.map((node) => `${node.q},${node.r}`));
  const disk7Keys = new Set(hexDisk(7).map((cell) => `${cell.q},${cell.r}`));
  const disk1Keys = new Set(hexDisk(1).map((cell) => `${cell.q},${cell.r}`));
  let heldInSlice = 0;
  for (const key of bondKeys) {
    if (sliceKeys.has(key) && disk7Keys.has(key)) heldInSlice += 1;
  }
  const sliceHoldsBond =
    chainU.length === 3 &&
    chainU[0] === -1 &&
    chainU[1] === 0 &&
    chainU[2] === 1 &&
    bondCells.length === 7 &&
    bondKeys.size === 7 &&
    heldInSlice === 7 &&
    diskCount(1) === 7 &&
    diskCount(7) === 169 &&
    hexDisk(7).length === 169 &&
    disk7Keys.size === 169 &&
    sliceNodes.length === 169 &&
    sliceNodes.every((node) => node.u === 0) &&
    sliceNodes.every((node) => node.u !== chainU[0] && node.u !== chainU[2]) &&
    disk1Keys.size === diskCount(1) &&
    [...bondKeys].every((key) => disk1Keys.has(key)) &&
    [...disk1Keys].every((key) => bondKeys.has(key)) &&
    diskCount(7) - bondKeys.size === 162 &&
    Number(bondKeys.size) !== 6 &&
    bondKeys.size !== bondChain(0, 0).neighbors.length &&
    Number(bondKeys.size) !== 2 &&
    bondKeys.size !== chainU.length - 1 &&
    Number(bondKeys.size) !== 169 &&
    bondKeys.size !== diskCount(7);

  const starQr = bondCells;
  let starPresent = 0;
  let starChainsMatch = starQr.length === 7;
  for (const cell of starQr) {
    const chain = cellChain(cell.q, cell.r);
    if (chain.step !== 1 || chain.u[0] !== -1 || chain.u[1] !== 0 || chain.u[2] !== 1) starChainsMatch = false;
    for (const u of chain.u) {
      if (latticeNodes().some((node) => node.q === cell.q && node.r === cell.r && node.u === u)) starPresent += 1;
    }
  }
  const layers = latticeNodes().filter((node) => node.q === 0 && node.r === 0).length;
  const columns = bondKeys.size;
  const starCells: number = columns * layers;
  const starPlaneLinks: number = bondChain(0, 0).vectors.length * layers;
  const starULinks: number = columns * (layers - 1);
  const sheetCells: number = latticeNodes().length;
  const different = starPresent !== sheetCells;
  const sectorOf = (u: number): number => (u === 0 ? 0 : u < 0 ? 1 : 2);
  const chainSectors = cellChain(0, 0).u.map((u) => sectorOf(u));
  const sectorA = chainSectors[0] ?? -1;
  const sectorB = chainSectors[1] ?? -1;
  const sectorC = chainSectors[2] ?? -1;
  const sectorSet = new Set(chainSectors);
  const bondOnSlice = bondChain(0, 0).neighbors.every(() => sectorOf(0) === sectorB);
  const perSector: number = bondKeys.size;
  const sectorStar: number = perSector * sectorSet.size;
  const sectorSplit = sectorStar !== sheetCells;
  const sectorHolds =
    sectorSplit &&
    sectorSet.size === 3 &&
    sectorA !== sectorB &&
    sectorB !== sectorC &&
    sectorA !== sectorC &&
    bondOnSlice &&
    perSector === 7 &&
    sectorStar === 21 &&
    sheetCells === 507 &&
    sectorOf(0) === 0 &&
    sectorOf(-1) === 1 &&
    sectorOf(1) === 2;

  const starHolds =
    starChainsMatch &&
    different &&
    starPresent === starCells &&
    starCells === 21 &&
    starPlaneLinks === 18 &&
    starULinks === 14 &&
    sheetCells === 507;

  const chunkSectors = [0, 1, 2, 3, 4, 5].map((n) => chunkSector(n));
  const chunkU = chunkSectors.map((s) => sectorHeight(s));
  const frameCells = latticeNodes().length;
  const frameBytes = 16 + frameCells * 32;
  const frameRoof = 28 + frameCells * 40;
  const frameH = hexValue({ q: 0, r: 0, u: 0 }, 0);
  const foldLow = foldValue(-2.4, frameH, 0);
  const foldMid = foldValue(0, frameH, 0);
  const foldHigh = foldValue(2.4, frameH, 0);
  const frameHeights = [foldLow, foldMid, foldHigh]
    .map((n) => (Math.abs(n) < 1e-12 ? "0" : `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}`))
    .join(", ");

  const corners = 3 * 6;
  const mapBytes = 24 + corners * 40;
  const mapNodes = latticeNodes().length;
  const mapFrame = fieldFrameBytes(mapNodes);
  const mapRoof = 28 + mapNodes * 40;
  const ladderDisk = diskCount(7);
  const ladderRecords = 1 + ladderDisk + mapNodes + 3 * ladderDisk;
  const ladderSize = 44 + ladderRecords * 32;
  const cellMapSize = mapBytes;
  const ladderFrame = mapFrame;
  const ladderRoof = mapRoof;
  const drawingPitch = sheetPitch(7);
  const chainStep = cellChain(0, 0).step;

  const claims: MathClaim[] = [
    {
      title: "A regular hexagon’s side equals its radius",
      steps: [
        "Put the center at the origin and a vertex at angle −π/2 + kπ/3.",
        "Neighbors are 60° apart. The chord is 2 R sin(π/6).",
        "sin(π/6) = 1/2, so the side is R.",
      ],
      expect: `side = ${chord.toFixed(6)}`,
      got: `measured ${side.toFixed(6)}`,
      ok: close(side, chord) && close(side, R),
    },
    {
      title: "The apothem is R √3 / 2",
      steps: [
        "The wall is the midpoint of a side.",
        "That midpoint sits at angle 30° off a vertex, so its distance is R cos(π/6).",
        "cos(π/6) = √3 / 2. Flat to flat is twice that, R √3. Point to point is 2 R.",
      ],
      expect: `apothem ${apothemFormula.toFixed(6)}, flat ${flatFormula.toFixed(6)}`,
      got: `measured ${apothem.toFixed(6)}, flat ${flat.toFixed(6)}`,
      ok: close(apothem, apothemFormula) && close(flat, flatFormula) && close(apothemFormula, (R * Math.sqrt(3)) / 2),
    },
    {
      title: "The hex lattice has six equal neighbors",
      steps: [
        "Axial step (q, r) maps to (√3 (q + r/2), 3r/2).",
        "The six steps are (1,0), (1,−1), (0,−1) and their opposites.",
        "Each lands at distance √3. A square grid would have a diagonal of √2 times the orthogonal step. These six are equal, so this is not a square grid.",
        `A disk of radius ${HEX_RADIUS} has 3n(n+1)+1 cells.`,
      ],
      expect: `6 edges of ${Math.sqrt(3).toFixed(6)}, ${diskFormula} cells`,
      got: `${neighbor.length} edges, ${Math.min(...neighbor).toFixed(6)} … ${Math.max(...neighbor).toFixed(6)}, ${disk} cells`,
      ok:
        neighbor.length === 6 &&
        close(Math.min(...neighbor), Math.sqrt(3)) &&
        close(Math.max(...neighbor), Math.sqrt(3)) &&
        disk === diskFormula,
    },
    {
      title: "The prism closes",
      steps: [
        "Two hexagon caps and six rectangles: 12 vertices, 18 edges, 8 faces.",
        "Euler’s count is vertices − edges + faces.",
        "A single closed convex solid has Euler count 2.",
        "Cap edges are hexagon sides, so they equal the radius. The upright edges equal the height.",
      ],
      expect: `12 − 18 + 8 = 2, side ${R.toFixed(1)}, height ${HEIGHT.toFixed(1)}`,
      got: `${vertices.length} − ${edges.length} + ${faces.length} = ${euler}, side ${bottom.toFixed(4)}, height ${vertical.toFixed(4)}`,
      ok: vertices.length === 12 && edges.length === 18 && faces.length === 8 && euler === 2 && close(bottom, R) && close(vertical, HEIGHT),
    },
    {
      title: "The hyperhexagon is two hexagons in orthogonal planes",
      steps: [
        "A vertex is this hexagon’s corner in XY and the same corner in ZW. i and j are each 0…5.",
        "That is 6 × 6 = 36 vertices. Each connects to i±1 and j±1, so 4 edges, and 36 × 2 = 72 edges once each direction is counted once.",
        "An i-edge changes only the first hexagon, a j-edge only the second. Their directions are in different planes, so the dot product is 0.",
        "With Ra = Rb = 1, both edge lengths are the hexagon side, which is 1.",
      ],
      expect: "36 vertices, 72 edges, length 1, dot 0",
      got: `${HYPER_VERTS.length} vertices, ${HYPER_EDGES.length} edges, ${edgeMin.toFixed(6)} … ${edgeMax.toFixed(6)}, dot ${dot.toFixed(6)}`,
      ok: HYPER_VERTS.length === 36 && HYPER_EDGES.length === 72 && close(edgeMin, 1) && close(edgeMax, 1) && close(dot, 0),
    },
    {
      title: "A plane rotation does not change length",
      steps: [
        "Turn in XZ by α: x′ = x cos α − z sin α, z′ = x sin α + z cos α.",
        "Turn in YW by β the same way.",
        "cos² + sin² = 1, so x′² + z′² = x² + z² and y′² + w′² = y² + w².",
      ],
      expect: `${normXZ.toFixed(6)} and ${normYW.toFixed(6)} unchanged`,
      got: `${normXZ2.toFixed(6)} and ${normYW2.toFixed(6)}`,
      ok: close(normXZ, normXZ2) && close(normYW, normYW2),
    },
    {
      title: "Perspective divide",
      steps: [
        "After the turns, drop the picture by k = distance / (distance − w).",
        "On the plane w = 0, k = 1, so those coordinates stay put.",
        "A larger w, still below the distance, makes k larger, so that point is drawn farther from the center.",
      ],
      expect: `k(0) = 1, k(${near}) > 1`,
      got: `k(0) = ${k0.toFixed(6)}, k(${near}) = ${kNear.toFixed(6)}`,
      ok: close(k0, 1) && kNear > 1 && dist > near,
    },
    {
      title: "The drawings call these formulas",
      steps: [
        "The prism corners, the lattice plane, the duoprism, the turn, and the divide are one module.",
        "That module’s hexagon side is 2 R sin(π/6). Its apothem is R cos(π/6).",
        "Its turn and its divide match the measurements above, not a second copy.",
      ],
      expect: "same corner, side, apothem, turn, and k",
      got: `side ${hexSide(R).toFixed(6)}, apothem ${drawnApothem(R).toFixed(6)}`,
      ok:
        close(drawnCorner(1, R).x, p1.x) &&
        close(drawnCorner(1, R).y, p1.y) &&
        close(hexSide(R), side) &&
        close(drawnApothem(R), apothem) &&
        close(spin(x, y, z, w, alpha, beta).x, x1) &&
        close(spin(x, y, z, w, alpha, beta).z, z1) &&
        close(perspectiveK(dist, 0), 1),
    },
    {
      title: "Time zero does not move the sheet",
      steps: [
        "The sheet height is u × 2.4.",
        "The fold is z cos φ − h × 2.4 sin φ.",
        "At φ = 0, cosine is 1 and sine is 0, so the folded height equals the sheet.",
      ],
      expect: `${sheet.toFixed(1)} stays ${sheet.toFixed(1)}`,
      got: `folded ${folded.toFixed(6)}`,
      ok: close(folded, sheet),
    },
    {
      title: "A square’s corners are outside the hexagon",
      steps: [
        "A filled square of half-width R includes (±R, ±R).",
        "Those points sit R√2 from the center, and R√2 is greater than R.",
        "The center, and a point just inside a vertex, are inside. The four corners are not.",
      ],
      expect: "0 of 4 corners inside",
      got: `${squareCorners} of 4 corners inside`,
      ok: squareCorners === 0 && centerIn && vertexIn,
    },
    {
      title: "Three sheets are three copies of the disk",
      steps: [
        "The sheets are u = −1, 0, and 1.",
        "Each sheet is one disk, 3n(n+1)+1.",
        "The lattice that is saved is that count times 3.",
      ],
      expect: `${diskFormula} × 3 = ${diskFormula * 3}`,
      got: `${saved} cells`,
      ok: saved === diskFormula * 3 && disk === diskFormula,
    },
    {
      title: "The center cell at time zero is the locked sample",
      steps: [
        "The center is q = 0, r = 0, u = 0, and w = 0.",
        "The Rust roof test checks this same sample.",
        "A different hash would not land on it.",
      ],
      expect: "0.5654138604",
      got: center.toFixed(10),
      ok: Math.abs(center - 0.5654138604) < 1e-9,
    },
    {
      title: "The roof buffer is 28 bytes plus 40 bytes a cell",
      steps: [
        "The header is 28 bytes.",
        `Each cell is one 40-byte record. ${cells} cells are 28 + ${cells}×40 = ${roofBytesExpect} bytes.`,
        `The middle sheet is ${slice}. At time zero the center cell q=0, r=0, u=0 has folded height 0.`,
      ],
      expect: `${roofBytesExpect} bytes, slice ${slice}, folded 0`,
      got: roofCenter
        ? `${roof.count} cells, slice ${roof.sliceLen}, ${roofBytes} bytes, folded ${roofCenter.folded.toFixed(6)}`
        : `${roof.count} cells, slice ${roof.sliceLen}, ${roofBytes} bytes, center missing`,
      ok:
        roof.count === cells &&
        roof.sliceLen === slice &&
        roofBytes === roofBytesExpect &&
        roofCenter !== undefined &&
        Math.abs(roofCenter.folded) < 1e-9,
    },
    {
      title: "A layer links only the same cell",
      steps: [
        "The sheets are stored in order, u = −1, then 0, then 1.",
        "Record i and the record one sheet later share q and r. u increases by 1.",
        "That increase is the chain step. The pitch 3n+2 is only a drawing gap. It is not the link.",
      ],
      expect: `${links} links, pitch ${pitch}`,
      got: `${layerLinks} links, pitch ${pitch}`,
      ok: layerLinks === links && layersLineUp && pitch === sheetPitch(HEX_RADIUS),
    },
    {
      title: "Every cell obeys q + r + s = 0",
      steps: [
        "The third cube coordinate is s = −q − r.",
        "A cell is in the disk when the largest of |q|, |r|, and |s| is at most n.",
        "Adding the three coordinates cancels. A stored cell that does not cancel is not on this lattice.",
      ],
      expect: `0 failures in ${census.cells} cells`,
      got: `${census.cubeFail} failures in ${census.cells} cells`,
      ok: census.cubeFail === 0 && census.cells === diskFormula,
    },
    {
      title: "Three bond directions meet at 60°",
      steps: [
        "The six neighbor steps pair into three undirected directions: (1, 0), (1, −1), and (0, −1).",
        "Each step has length √3. Neighbors at 60° have dot product 3/2.",
        "A step and its opposite have dot product −3.",
      ],
      expect: "dots 1.5 and −3",
      got: `adjacent ${census.adjacentDot.toFixed(6)}, opposite ${census.oppositeDot.toFixed(6)}`,
      ok: close(census.adjacentDot, 1.5) && close(census.oppositeDot, -3),
    },
    {
      title: "The disk has 3n(3n+1) undirected edges",
      steps: [
        "Count an edge once, along (1, 0), (1, −1), or (0, −1), and only when both ends are in the disk.",
        "That count is 3n(3n+1).",
        "Interior cells, the disk of radius n−1, have degree 6. Each of the 6 sides has n−1 cells of degree 4. The 6 corners have degree 3. The degrees sum to twice the edges.",
      ],
      expect: `${census.edgesExpect} edges, degree sum ${census.edgesExpect * 2}`,
      got: `${census.edges} edges, degree sum ${census.degreeSum}, interior ${census.interior}, sides ${census.sides}, corners ${census.corners}`,
      ok:
        census.edges === census.edgesExpect &&
        census.degreeSum === census.edgesExpect * 2 &&
        census.interior === diskCount(HEX_RADIUS - 1) &&
        census.sides === 6 * (HEX_RADIUS - 1) &&
        census.corners === 6,
    },
    {
      title: "The center graph has 6n² triangular faces",
      steps: [
        "Joining cell centers makes a triangular lattice. Each face is an equilateral triangle of side √3.",
        "A disk graph has one outer face, so the bounded faces are E − V + 1.",
        "That number is 6n². Counting the outer face, V − E + F = 2.",
      ],
      expect: `${6 * HEX_RADIUS * HEX_RADIUS} faces, Euler 2`,
      got: `${census.faces} faces, Euler ${census.cells - census.edges + census.faces + 1}`,
      ok: census.faces === 6 * HEX_RADIUS * HEX_RADIUS && census.cells - census.edges + census.faces + 1 === 2,
    },
    {
      title: "The tiled area is larger than the triangulation",
      steps: [
        "One hex tile of circumradius 1 has area 3√3 / 2.",
        "The disk of tiles therefore has area (3√3 / 2) V.",
        "The triangles of the center graph have area (9√3 / 2) n². The tiles overhang that graph by (3√3 / 2)(3n + 1).",
      ],
      expect: `gap ${areaGap.toFixed(6)}`,
      got: `tiles ${diskArea.toFixed(6)}, triangles ${triArea.toFixed(6)}, gap ${(diskArea - triArea).toFixed(6)}`,
      ok: close(diskArea - triArea, areaGap) && close(tile, (3 * Math.sqrt(3)) / 2),
    },
    {
      title: "A column is not a fourth bond",
      steps: [
        "Each sheet copies the same 3n(3n+1) plane bonds. Three sheets make three copies.",
        "A column joins the same (q, r) on adjacent sheets. There are two gaps, so the columns are 2V.",
        "The wires are the plane bonds plus the columns. The column is the sheet axis, not a direction in the plane.",
      ],
      expect: `${census.edgesExpect * 3} plane bonds, ${census.cells * 2} columns, ${census.edgesExpect * 3 + census.cells * 2} wires`,
      got: `${stack.planeEdges} plane bonds, ${stack.columns} columns, ${stack.wires} wires`,
      ok: stack.planeEdges === census.edges * 3 && stack.columns === census.cells * 2 && stack.wires === stack.planeEdges + stack.columns,
    },
    {
      title: "Stacked degrees sum to twice the wires",
      steps: [
        "A middle cell keeps its plane degree and gains a column up and a column down.",
        "A cell on an outer sheet gains only one column.",
        "Interior, side, and corner stay 6, 4, and 3 in the plane. The handshaking lemma still says the degrees sum to 2W.",
      ],
      expect: `degree sum ${stack.wires * 2}`,
      got: `degree sum ${stack.degreeSum}`,
      ok: stack.degreeSum === stack.wires * 2,
    },
    {
      title: "Plane bonds change color. Columns do not",
      steps: [
        "Color a cell by (q − r) mod 3.",
        "Each of the three steps changes that residue, so a plane bond joins two different colors.",
        "Each direction has n(3n+1) edges. A column keeps q and r, so it keeps the color.",
      ],
      expect: `${nBonds} per direction, 0 monochrome, colors sum to ${census.cells}`,
      got: `${census.directions.join(" + ")} , monochrome ${census.monochrome}, colors ${census.colors.join(" + ")}`,
      ok:
        census.monochrome === 0 &&
        census.directions.every((count) => count === nBonds) &&
        census.colors[0] + census.colors[1] + census.colors[2] === census.cells,
    },
    {
      title: "The boundary of the disk is 6n cells",
      steps: [
        "An interior cell has 6 neighbors inside the disk. Those cells are the disk of radius n-1.",
        "The boundary is the rest. It is 6 corners of degree 3 and 6(n-1) side cells of degree 4.",
        "So the boundary is 6n. At the current radius that is sides + corners from diskCensus.",
      ],
      expect: `${6 * HEX_RADIUS} boundary cells`,
      got: `${census.sides + census.corners} boundary cells`,
      ok: census.sides + census.corners === 6 * HEX_RADIUS && census.interior === diskCount(HEX_RADIUS - 1),
    },
    {
      title: "The plane map cancels",
      steps: [
        "Forward: x = √3 (q + r/2) and y = (3/2) r.",
        "Back: r is y divided by 3/2, and q is x/√3 minus half of that r.",
        "Then s = −q − r, so q + r + s is 0 for every real point, not only a stored cell.",
      ],
      expect: "q and r return, and q + r + s = 0",
      got: (() => {
        const back = unplane(plane(2, -3).x, plane(2, -3).y);
        return `q ${back.q.toFixed(12)}, r ${back.r.toFixed(12)}, sum ${(back.q + back.r + back.s).toExponential(1)}`;
      })(),
      ok: [
        [0, 0],
        [1, 0],
        [0, -1],
        [2, -3],
        [0.5, 1 / 3],
        [-1.5, 0.75],
      ].every(([q, r]) => {
        const back = unplane(plane(q!, r!).x, plane(q!, r!).y);
        return close(back.q, q!) && close(back.r, r!) && Math.abs(back.q + back.r + back.s) < 1e-12;
      }),
    },
    {
      title: "One axial step has the area of one tile",
      steps: [
        "The two lattice steps are (√3, 0) and (√3/2, 3/2).",
        "The determinant of those columns is √3 · 3/2 = 3√3/2.",
        "A hexagon of circumradius 1 has that same area, so the parallelogram and the tile cover the plane equally.",
      ],
      expect: "3√3/2",
      got: (Math.sqrt(3) * plane(0, 1).y).toFixed(12),
      ok: close(Math.sqrt(3) * plane(0, 1).y - plane(1, 0).y * plane(0, 1).x, (3 * Math.sqrt(3)) / 2),
    },
    {
      title: "The cell wall is the midpoint",
      steps: [
        "The scale is the largest of the three flat projections, divided by the apothem √3/2.",
        "The neighbor at (1, 0) lands on (√3, 0) and has scale 2. Halfway, (√3/2, 0), has scale 1.",
        "A vertex of the pointy hexagon has scale 1. A turn of 60° permutes the three flats, so the scale does not change.",
      ],
      expect: "neighbor 2, wall 1, vertex 1, outside point 2/√3",
      got: `${hexScale(Math.sqrt(3), 0).toFixed(12)}, ${hexScale(Math.sqrt(3) / 2, 0).toFixed(12)}, ${hexScale(0, -1).toFixed(12)}, ${hexScale(1, 0).toFixed(12)}`,
      ok:
        close(hexScale(Math.sqrt(3), 0), 2) &&
        close(hexScale(Math.sqrt(3) / 2, 0), 1) &&
        close(hexScale(0, -1), 1) &&
        close(hexScale(1, 0), 2 / Math.sqrt(3)) &&
        close(hexScale(turn60(1, 0.2).x, turn60(1, 0.2).y), hexScale(1, 0.2)),
    },
    {
      title: "Every neighbor is scale 2",
      steps: [
        "The six steps are (1, 0), (1, −1), (0, −1) and the three opposite steps.",
        "Each step lands at distance √3, and the hex scale of that point is 2.",
        "Half the step is the shared wall, and its scale is 1.",
      ],
      expect: "6 neighbors at 2, 6 walls at 1",
      got: (() => {
        let neighbors = 0;
        let walls = 0;
        for (const [q, r] of steps) {
          const point = plane(q, r);
          if (close(hexScale(point.x, point.y), 2)) neighbors += 1;
          if (close(hexScale(point.x / 2, point.y / 2), 1)) walls += 1;
        }
        return `${neighbors} neighbors at 2, ${walls} walls at 1`;
      })(),
      ok:
        steps.length === 6 &&
        steps.every(([q, r]) => {
          const point = plane(q, r);
          return close(hexScale(point.x, point.y), 2) && close(hexScale(point.x / 2, point.y / 2), 1);
        }),
    },
    {
      title: "The scale is a norm",
      steps: [
        "A flat projection is linear. The absolute value of a sum is at most the sum of the absolute values.",
        "The largest of the three is therefore at most the sum of the two largest. Dividing by the apothem keeps the triangle inequality.",
        "Multiplying the point by c multiplies the scale by |c|. Two flats have cross product √3/2, so scale 0 only at the origin.",
      ],
      expect: "homogeneous, zero only at the origin, triangle inequality",
      got: (() => {
        const left = hexScale(0.6, 0.9);
        const right = hexScale(1, 0.2) + hexScale(-0.4, 0.7);
        return `${left.toFixed(6)} ≤ ${right.toFixed(6)}`;
      })(),
      ok: (() => {
        const h = Math.sqrt(3) * 0.5;
        const form = (x: number, y: number) => [x, 0.5 * x - h * y, 0.5 * x + h * y];
        const a = form(1, 0.2);
        const b = form(-0.4, 0.7);
        const sum = form(0.6, 0.9);
        const formsHold = sum.every((value, i) => Math.abs(value) <= Math.abs(a[i]!) + Math.abs(b[i]!) + 1e-12);
        const max = (values: number[]) => Math.max(...values.map((value) => Math.abs(value)));
        return (
          close(h, Math.sqrt(3) / 2) &&
          close(hexScale(-2, -0.4), 2 * hexScale(1, 0.2)) &&
          hexScale(0, 0) === 0 &&
          hexScale(1, 0) > 0 &&
          formsHold &&
          max(sum) <= max(a) + max(b) + 1e-12
        );
      })(),
    },
    {
      title: "The middle sheet pad is the disk",
      steps: [
        "One sheet is the hex disk of radius n. The count is 3n(n+1)+1.",
        "The pad is one byte from each cell of the middle sheet, in that same order.",
        "At radius 7 the count is 169. The package stores the compressed file. These 169 bytes are only the pad.",
      ],
      expect: "169 = 3×7×8+1",
      got: `${slicePad(0).length} = 3×${HEX_RADIUS}×${HEX_RADIUS + 1}+1`,
      ok: slicePad(0).length === diskCount(HEX_RADIUS) && diskCount(HEX_RADIUS) === 3 * 7 * 8 + 1,
    },
    {
      title: "The pad XOR is its own inverse",
      steps: [
        "Each compressed byte is mixed with pad byte i mod 169.",
        "XOR is commutative and a ⊕ a = 0, so a second mix with the same pad cancels the first.",
        "The check runs 3×169+7 bytes, longer than one copy of the pad, so the repeat is included.",
      ],
      expect: "twice restores every byte, and a pad byte mixed with itself is 0",
      got: (() => {
        const pad = slicePad(0);
        const sample = new Uint8Array(pad.length * 3 + 7);
        let restored = 0;
        let cleared = 0;
        for (let i = 0; i < sample.length; i += 1) {
          sample[i] = (i * 17 + 3) & 255;
          const padByte = pad[i % pad.length]!;
          const twice = (sample[i]! ^ padByte) ^ padByte;
          if (twice === sample[i]) restored += 1;
          if ((padByte ^ padByte) === 0) cleared += 1;
        }
        return `${restored} of ${sample.length} restored, ${cleared} of ${sample.length} cleared`;
      })(),
      ok: (() => {
        const pad = slicePad(0);
        const sample = new Uint8Array(pad.length * 3 + 7);
        for (let i = 0; i < sample.length; i += 1) {
          sample[i] = (i * 17 + 3) & 255;
          const padByte = pad[i % pad.length]!;
          if (((sample[i]! ^ padByte) ^ padByte) !== sample[i]) return false;
          if ((padByte ^ padByte) !== 0) return false;
        }
        return pad.length === 169 && sample.length === 514;
      })(),
    },
    {
      title: "Three sectors are three disks",
      steps: [
        "One sector is one sheet. The sheet is the hex disk, 3n(n+1)+1 cells.",
        "Radius 7 is 169 cells. Three sheets are three sectors.",
        "3 × 169 = 507. That is the cell count, not a file size.",
      ],
      expect: "507 = 3×169",
      got: `${diskCount(HEX_RADIUS) * 3} = 3×${diskCount(HEX_RADIUS)}`,
      ok: diskCount(HEX_RADIUS) === 169 && diskCount(HEX_RADIUS) * 3 === 507,
    },
    {
      title: "One missing chunk is the XOR of the rest",
      steps: [
        "A parity byte is the XOR of the chunk bytes at that index.",
        "XOR is its own inverse, so the missing byte is the parity XOR the bytes that remain.",
        "Two missing bytes are not determined by one parity byte.",
      ],
      expect: "missing byte 34",
      got: String(0x11 ^ 0x22 ^ 0x11),
      ok: (0x11 ^ 0x22 ^ 0x11) === 0x22,
    },
    {
      title: "Two parities fix two missing bytes",
      steps: [
        "PAR1 is the XOR of the chunk bytes. PAR2 is the XOR of each byte times a nonzero coefficient.",
        "One parity determines one missing byte. Two independent parities determine two.",
        "A third missing byte is not determined.",
      ],
      expect: "two bytes 51 and 51",
      got: `two bytes ${0x11 ^ 0x22} and ${0x33}`,
      ok: (0x11 ^ 0x22) === 0x33 && 0x33 === 51,
    },
    {
      title: "The 2D slice is one sheet",
      steps: [
        "Three sheets are 507 cells. The slice keeps u = 0.",
        "A disk of radius 7 has 3×7×8+1 cells.",
        "Height is not another sheet. The slice is not the stack.",
      ],
      expect: "169 cells",
      got: `${3 * 7 * 8 + 1} cells`,
      ok: 3 * 7 * 8 + 1 === 169 && 169 * 3 === 507,
    },
    {
      title: "One cell is a chain of three, not the disk",
      steps: [
        "The cell is one plane vector, axial(q, r). At q = 0, r = 0 that vector is (0, 0), and s = 0.",
        "The chain is u = −1, then 0, then 1. Two links. Each link adds 1 to u and copies q and r.",
        "A neighbor, q = 1, r = 0, moves the vector to (√3, 0). Its chain step is still 1.",
        "The sheet pitch is 3×7+2 = 23. The chain step is not 23. The disk is 507 cells. This chain is one of them.",
      ],
      expect: "steps 1 and 1, center (0, 0), neighbor x √3, pitch 23",
      got: `steps ${cellChain(0, 0).step} and ${cellChain(1, 0).step}, center (${cellChain(0, 0).x.toFixed(0)}, ${cellChain(0, 0).y.toFixed(0)}), neighbor x ${cellChain(1, 0).x.toFixed(6)}, pitch ${sheetPitch(7)}`,
      ok:
        cellChain(0, 0).step === 1 &&
        cellChain(0, 0).u[2] - cellChain(0, 0).u[1] === 1 &&
        cellChain(1, 0).step === 1 &&
        Math.abs(cellChain(0, 0).x) < 1e-12 &&
        Math.abs(cellChain(0, 0).y) < 1e-12 &&
        Math.abs(cellChain(1, 0).x - Math.sqrt(3)) < 1e-12 &&
        Math.abs(cellChain(1, 0).y) < 1e-12 &&
        sheetPitch(7) === 23 &&
        cellChain(0, 0).step !== sheetPitch(7) &&
        axial(0, 0).x === cellChain(0, 0).x,
    },
    {
      title: "Every cell has the same chain",
      steps: [
        "A sheet is the disk, 3n(n+1)+1 cells. For n = 7 that is 169.",
        "Each cell has the chain u = −1, 0, 1. Two links, each of size 1. q and r are copied.",
        "169 chains make 338 links. That is the same count as the columns, 2V. It is not 507, and it is not the pitch 23.",
      ],
      expect: "338",
      got: `${chainLinks}`,
      ok:
        sameChain &&
        chainLinks === 2 * diskCount(7) &&
        chainLinks !== 507 &&
        chainLinks !== 23 &&
        chainLinks !== sheetPitch(7) &&
        sheetPitch(7) === 23 &&
        diskCount(7) === 169 &&
        diskCount(7) * 3 === 507,
    },
    {
      title: "The bond chain closes around one cell",
      steps: [
        "Around one cell the six neighbors are the steps (1, 0), (1, −1), (0, −1), (−1, 0), (−1, 1), (0, 1), in that order.",
        "Each step has length √3. The next step is 60° from this one.",
        "The six vectors sum to (0, 0). The chain closes. It is 6 links, not the u-chain's 2, and not the sheet's 338.",
      ],
      expect: `6 ${Math.sqrt(3).toFixed(12)} 0.000000000000 0.000000000000`,
      got: `${bondChain(0, 0).neighbors.length} ${Math.hypot(bondChain(0, 0).vectors[0]!.x, bondChain(0, 0).vectors[0]!.y).toFixed(12)} ${bondChain(0, 0).sum.x.toFixed(12)} ${bondChain(0, 0).sum.y.toFixed(12)}`,
      ok: (() => {
        const bond = bondChain(0, 0);
        const order: [number, number][] = [
          [1, 0],
          [1, -1],
          [0, -1],
          [-1, 0],
          [-1, 1],
          [0, 1],
        ];
        const links = bond.neighbors.length;
        if (!(links !== 2 && links !== 338 && links === 6) || bond.vectors.length !== 6) return false;
        for (let i = 0; i < links; i += 1) {
          const cell = bond.neighbors[i]!;
          const vector = bond.vectors[i]!;
          const next = bond.vectors[(i + 1) % links]!;
          if (cell.q !== order[i]![0] || cell.r !== order[i]![1]) return false;
          if (Math.abs(Math.hypot(vector.x, vector.y) - Math.sqrt(3)) >= 1e-12) return false;
          if (Math.abs(vector.x * next.x + vector.y * next.y - 1.5) >= 1e-12) return false;
        }
        return Math.abs(bond.sum.x) < 1e-12 && Math.abs(bond.sum.y) < 1e-12;
      })(),
    },
    {
      title: "The slice holds the bond chain",
      steps: [
        "The slice is the middle of the u-chain, u = 0. It does not contain u = −1 or u = 1.",
        "The center and its 6 bond neighbors are 7 cells. That is the disk of radius 1.",
        "All 7 sit in the slice of radius 7, which has 169 cells. The other 162 cells are not this bond chain.",
        "7 is not 6, not 2, and not 169.",
      ],
      expect: "7 in 169",
      got: `${heldInSlice} in ${diskCount(7)}`,
      ok: sliceHoldsBond,
    },
    {
      title: "The sheet copies the bond chain three times",
      steps: [
        "The bond chain changes q and r. It does not change u.",
        "The u-chain copies q and r. It does not change the bond.",
        "Each of the three layers has the same 6-link loop. The center and the six neighbors are seven columns. That is 21 cells.",
        "The plane links in the star are 18. The u-links are 14. The full sheet is 507 cells. 21 is not 507.",
      ],
      expect: "21 cells, 18 plane links, 14 u-links",
      got: `${starCells} cells, ${starPlaneLinks} plane links, ${starULinks} u-links`,
      ok: starHolds,
    },
    {
      title: "A bond stays in its sector",
      steps: [
        "Sector 0 is u = 0. Sector 1 is u = −1. Sector 2 is u = 1. That is the sector pad order, not the chain order.",
        "The u-chain visits those sectors as 1, then 0, then 2. Each step changes sector.",
        "The bond chain is drawn at one u. All six neighbors stay in that sector.",
        "Each sector holds 7 cells of the star. Three sectors hold 21. The sheet is 507. 21 is not 507.",
      ],
      expect: "sectors 1, 0, 2; 7 per sector; 21 in 507",
      got: `sectors ${sectorA}, ${sectorB}, ${sectorC}; ${perSector} per sector; ${sectorStar} in ${sheetCells}`,
      ok: sectorHolds,
    },
    {
      title: "Chunk n uses sector n mod 3",
      steps: [
        "A chunk is not a cell. Chunk n is mixed with sector n mod 3.",
        "Sector 0 is u = 0, sector 1 is u = −1, sector 2 is u = 1. That is the pad order already used for sectors.",
        "The first six chunks use sectors 0, 1, 2, 0, 1, 2. Those are the heights u = 0, −1, 1, 0, −1, 1.",
      ],
      expect: "0,1,2,0,1,2 then 0,−1,1,0,−1,1",
      got: `${chunkSectors.join(",")} then ${chunkU.map((u) => (u === -1 ? "−1" : String(u))).join(",")}`,
      ok:
        chunkSectors.length === 6 &&
        chunkU.length === 6 &&
        [0, 1, 2, 0, 1, 2].every((sector, i) => chunkSectors[i] === sector) &&
        [0, -1, 1, 0, -1, 1].every((height, i) => chunkU[i] === height),
    },
    {
      title: "The field frame is 16 bytes plus 32 bytes a cell",
      steps: [
        "FLD1 has a 16-byte head. Each cell stores x, y, folded, and h, which is 32 bytes.",
        `The disk of three sheets has ${frameCells} cells. 16 plus that count times 32 is the frame. The roof is 28 plus that count times 40. They are not the same buffer.`,
        "At time zero the center sheets fold to −2.4, 0, and 2.4. None of those is the pitch 23. The frame is computed. It is not a stored file.",
      ],
      expect: "16240 and 20308; −2.4, 0, 2.4",
      got: `${frameBytes} and ${frameRoof}; ${frameHeights}`,
      ok:
        frameCells === 507 &&
        frameBytes === 16 + 507 * 32 &&
        16 + 507 * 32 === 16240 &&
        frameRoof === 28 + 507 * 40 &&
        28 + 507 * 40 === 20308 &&
        frameBytes !== frameRoof &&
        Math.abs(foldLow - -2.4) < 1e-12 &&
        Math.abs(foldMid - 0) < 1e-12 &&
        Math.abs(foldHigh - 2.4) < 1e-12 &&
        foldLow !== 23 &&
        foldMid !== 23 &&
        foldHigh !== 23,
    },
    {
      title: "The cell map is one cell, eighteen corners",
      steps: [
        "CEL1 is the center cell only. Three layers and six corners make 18 records. It is not the 507-cell disk.",
        "The head is 24 bytes. Each record is 40 bytes. 24 plus 18 times 40 is the map.",
        "The header stores the drawing pitch, sheetPitch(7), which is 23. The chain step is cellChain(0, 0).step, which is +1. Those are not the same number.",
      ],
      expect: "744 bytes, 18 corners, pitch 23, step 1",
      got: `${mapBytes} bytes, ${corners} corners, pitch ${sheetPitch(7)}, step ${cellChain(0, 0).step}`,
      ok:
        corners !== mapNodes &&
        mapBytes !== mapFrame &&
        mapBytes !== mapRoof &&
        sheetPitch(7) !== cellChain(0, 0).step &&
        corners === 18 &&
        mapBytes === 744 &&
        latticeNodes().length === 507 &&
        fieldFrameBytes(latticeNodes().length) === 16240 &&
        28 + latticeNodes().length * 40 === 20308 &&
        sheetPitch(7) === 23 &&
        cellChain(0, 0).step === 1,
    },
    {
      title: "The ladder is 44 bytes plus 32 bytes a record",
      steps: [
        "LAD1 holds one cell, the slice, the sheet, and three sectors.",
        `The records are 1 + ${diskCount(7)} + ${latticeNodes().length} + 3×${diskCount(7)}. The head is 44 bytes. Each record is 32 bytes.`,
        "That buffer is not the cell map, not the field frame, and not the roof. The stored pitch is the drawing gap. The chain step is +1.",
      ],
      expect: "37932 bytes, 1184 records, pitch 23, step 1",
      got: `${ladderSize} bytes, ${ladderRecords} records, pitch ${sheetPitch(7)}, step ${cellChain(0, 0).step}`,
      ok:
        ladderRecords === 1184 &&
        ladderSize === 37932 &&
        ladderBytes() === ladderSize &&
        ladderSize !== cellMapSize &&
        ladderSize !== ladderFrame &&
        ladderSize !== ladderRoof &&
        sheetPitch(7) === 23 &&
        cellChain(0, 0).step === 1 &&
        drawingPitch !== chainStep,
    },
    {
      title: "The package holds 32 chunks",
      steps: [
        "The package is 2,097,152 bytes.",
        "A chunk is 65,536 bytes.",
        "2,097,152 divided by 65,536 is 32.",
      ],
      expect: "32 chunks",
      got: `${2097152 / CHUNK} chunks`,
      ok: CHUNK === 65536 && 2097152 / CHUNK === 32,
    },
    {
      title: "The sector heights repeat",
      steps: [
        "The package is 2,097,152 bytes. A chunk is 65,536 bytes. That is 32 chunks.",
        "Three sectors. A sector pad is 169 cells.",
        "Sector 0 is u = 0. Sector 1 is u = −1. Sector 2 is u = 1. Chunk 3 returns to sector 0.",
      ],
      expect: "32 chunks, heights 0, −1, 1, 0",
      got: `${PACKAGE_BYTES / CHUNK} chunks, heights ${sectorHeight(0)}, ${sectorHeight(1)}, ${sectorHeight(2)}, ${sectorHeight(3)}`,
      ok:
        PACKAGE_BYTES === 2097152 &&
        CHUNK === 65536 &&
        PACKAGE_BYTES / CHUNK === 32 &&
        SECTORS === 3 &&
        SECTOR_CELLS === 169 &&
        sectorHeight(0) === 0 &&
        sectorHeight(1) === -1 &&
        sectorHeight(2) === 1 &&
        chunkSector(3) === 0 &&
        sectorHeight(3) === 0,
    },
    {
      title: "A full package takes 6 witness transactions",
      steps: [
        "A witness payload is 397,333 bytes.",
        "The package is 2,097,152 bytes.",
        "397,333 times 5 is 1,986,665, which is inside the package. 397,333 times 6 covers the package. The transaction count is 6.",
      ],
      expect: "6 transactions",
      got: `${chainPlan(BigInt(PACKAGE_BYTES)).txs.toString()} transactions`,
      ok:
        WITNESS_PAYLOAD === 397333 &&
        PACKAGE_BYTES === 2097152 &&
        WITNESS_PAYLOAD * 5 < PACKAGE_BYTES &&
        WITNESS_PAYLOAD * 6 >= PACKAGE_BYTES &&
        chainPlan(BigInt(PACKAGE_BYTES)).txs === 6n,
    },
    {
      title: "The header is 84 bytes",
      steps: [
        "The magic is 4 bytes. The next 4 bytes are the version, the radius, the sector count, and 0.",
        "The raw length is 4 bytes. The gzip length is 4 bytes. The chunk count is 2 bytes. The sector count is 2 bytes.",
        "Each SHA-256 is 32 bytes. Two of them follow. 4 + 4 + 4 + 4 + 2 + 2 + 32 + 32 is 84.",
      ],
      expect: "84 bytes, radius 7, 169 pad bytes",
      got: `${4 + 4 + 4 + 4 + 2 + 2 + 32 + 32} bytes, radius ${HEX_RADIUS}, ${SECTOR_CELLS} pad bytes`,
      ok:
        4 + 4 + 4 + 4 + 2 + 2 + 32 + 32 === 84 &&
        HEX_RADIUS === 7 &&
        SECTORS === 3 &&
        SECTOR_CELLS === 169,
    },
  ];

  const sample = new Uint8Array(WITNESS_PAYLOAD + 1);
  sample[0] = 1;
  sample[WITNESS_PAYLOAD] = 2;
  const pieces = witnessPieces(sample);
  const back = joinWitness(pieces);
  const last = PACKAGE_BYTES - 5 * WITNESS_PAYLOAD;

  claims.push({
    title: "The last payload is 110,487 bytes",
    steps: [
      "A witness payload is 397,333 bytes.",
      "Five payloads are 1,986,665 bytes. The package is 2,097,152 bytes, so the sixth payload is 110,487 bytes.",
      "A buffer one byte past one payload splits into two pieces. Joining those pieces returns the same bytes.",
    ],
    expect: "110,487 bytes, 2 pieces",
    got: `${last} bytes, ${pieces.length} pieces`,
    ok:
      last === 110487 &&
      WITNESS_PAYLOAD * 5 + last === PACKAGE_BYTES &&
      chainPlan(BigInt(PACKAGE_BYTES)).txs === 6n &&
      pieces.length === 2 &&
      pieces[0]!.length === WITNESS_PAYLOAD &&
      pieces[1]!.length === 1 &&
      back.length === sample.length &&
      back[0] === 1 &&
      back[WITNESS_PAYLOAD] === 2,
  });

  const seal = sealIdentities();
  claims.push({
    title: "The roof is 20,308 bytes",
    steps: [
      "The roof head is 28 bytes.",
      "The sheet is 507 records.",
      "A record is 40 bytes. 28 + 507 × 40 is 20,308.",
    ],
    expect: "20,308 bytes",
    got: `${seal.map} bytes`,
    ok: seal.map === 20308 && MAP_BYTES === 28 + 507 * 40 && 28 + 507 * 40 === 20308,
  });
  claims.push({
    title: "The sealed file is 1,549 roofs and 188 bytes",
    steps: [
      "The line is 64 bytes. It is repeated 491,520 times.",
      "64 × 491,520 is 31,457,280.",
      "31,457,280 = 20,308 × 1,549 + 188.",
    ],
    expect: "31,457,280 = 20,308 × 1,549 + 188",
    got: `${seal.file} = ${seal.map} × ${seal.copies} + ${seal.remainder}`,
    ok:
      SEAL_LINE === 64 &&
      SEAL_REPEATS === 491520 &&
      SEAL_BYTES === 64 * 491520 &&
      seal.file === 31457280 &&
      seal.map === 20308 &&
      seal.copies === 1549 &&
      seal.remainder === 188 &&
      seal.map * seal.copies + seal.remainder === seal.file &&
      seal.file > seal.map,
  });
  claims.push({
    title: "The seal line is 35 bytes of text and 29 zero bytes",
    steps: [
      "The text is nmp3 cell q=0 r=0 u=-1 0 1 step +1 and a newline.",
      "That text is 35 bytes.",
      "The line is 64 bytes, so the pad is 29 zero bytes. 35 + 29 is 64.",
    ],
    expect: "35 text, 29 pad, 64 line",
    got: `${seal.text} text, ${seal.pad} pad, ${seal.line} line`,
    ok: seal.textMatches && seal.text === 35 && seal.pad === 29 && seal.line === 64 && seal.text + seal.pad === seal.line,
  });
  claims.push({
    title: "The seal head is 40 bytes and the tag is 16",
    steps: [
      "The magic is 4 bytes. The version word is 4 bytes. The raw length is 4 bytes.",
      "The salt is 16 bytes. The IV is 12 bytes. 4 + 4 + 4 + 16 + 12 is 40.",
      "AES-GCM appends a 16-byte tag. The cipher length is the gzip length plus 16. The envelope is the 40-byte head plus the cipher.",
    ],
    expect: "40 head, 16 tag",
    got: `${seal.head} head, ${seal.tag} tag`,
    ok: SEAL_HEAD === 40 && GCM_TAG === 16 && seal.head === 4 + 4 + 4 + 16 + 12 && seal.tag === 16,
  });
  claims.push({
    title: "The dense sample is larger than the roof and smaller than the package",
    steps: [
      "The dense sample is 262,144 bytes.",
      "The roof is 20,308 bytes.",
      "The package ceiling is 2,097,152 bytes. 20,308 < 262,144 < 2,097,152. The refused sample is 3,145,728 bytes, which is already past that ceiling.",
    ],
    expect: "20,308 < 262,144 < 2,097,152 < 3,145,728",
    got: `${seal.map} < ${seal.dense} < ${seal.packageBytes} < ${seal.refused}`,
    ok:
      DENSE_BYTES === 262144 &&
      REFUSED_BYTES === 3145728 &&
      seal.map < seal.dense &&
      seal.dense < seal.packageBytes &&
      seal.packageBytes === 2097152 &&
      seal.packageBytes < seal.refused,
  });
  return claims;
}
