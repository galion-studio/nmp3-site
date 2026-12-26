import { apothem, duoprismVertex, hexSide, perspectiveK, spin } from "@/lib/geom";

export type V4 = { x: number; y: number; z: number; w: number };

export type ProjName = "xy" | "zw" | "xz" | "perspective";

export const PROJECTIONS: { id: ProjName; title: string; note: string }[] = [
  { id: "xy", title: "Drop ZW", note: "Keep the first hexagon. Discard the second plane." },
  { id: "zw", title: "Drop XY", note: "Keep the second hexagon. Discard the first plane." },
  { id: "xz", title: "Drop YW", note: "One axis from each hexagon. No divide." },
  { id: "perspective", title: "Perspective", note: "Divide by distance minus W. Nearer vertices grow." },
];

const STEPS = 6;

function vertex(i: number, j: number): V4 {
  return duoprismVertex(i, j, 1, 1);
}

export const HYPER_VERTS: V4[] = Array.from({ length: STEPS * STEPS }, (_, n) =>
  vertex(Math.floor(n / STEPS), n % STEPS),
);

export const HYPER_EDGES: [number, number][] = HYPER_VERTS.flatMap((_, n) => {
  const i = Math.floor(n / STEPS);
  const j = n % STEPS;
  return [
    [n, ((i + 1) % STEPS) * STEPS + j] as [number, number],
    [n, i * STEPS + ((j + 1) % STEPS)] as [number, number],
  ];
});

export type HyperProof = {
  vertices: number;
  edges: number;
  degree: number;
  edgeMin: number;
  edgeMax: number;
  orthogonal: number;
};

function length(a: V4, b: V4): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z, a.w - b.w);
}

export function hyperProof(): HyperProof {
  const degree = new Array<number>(HYPER_VERTS.length).fill(0);
  let edgeMin = Infinity;
  let edgeMax = -Infinity;
  for (const [a, b] of HYPER_EDGES) {
    degree[a] += 1;
    degree[b] += 1;
    const span = length(HYPER_VERTS[a]!, HYPER_VERTS[b]!);
    edgeMin = Math.min(edgeMin, span);
    edgeMax = Math.max(edgeMax, span);
  }
  const along = HYPER_VERTS[STEPS]!;
  const across = HYPER_VERTS[1]!;
  const origin = HYPER_VERTS[0]!;
  const orthogonal =
    (along.x - origin.x) * (across.x - origin.x) +
    (along.y - origin.y) * (across.y - origin.y) +
    (along.z - origin.z) * (across.z - origin.z) +
    (along.w - origin.w) * (across.w - origin.w);
  return {
    vertices: HYPER_VERTS.length,
    edges: HYPER_EDGES.length,
    degree: degree.every((n) => n === 4) ? 4 : Math.min(...degree),
    edgeMin,
    edgeMax,
    orthogonal,
  };
}

export function rotate4(p: V4, alpha: number, beta: number): V4 {
  return spin(p.x, p.y, p.z, p.w, alpha, beta);
}

export function project4(p: V4, mode: ProjName, dist: number): { x: number; y: number; depth: number } {
  if (mode === "xy") return { x: p.x, y: p.y, depth: p.w };
  if (mode === "zw") return { x: p.z, y: p.w, depth: p.y };
  if (mode === "xz") return { x: p.x, y: p.z, depth: p.w };
  const k = perspectiveK(dist, p.w);
  return { x: p.x * k, y: p.y * k, depth: p.w };
}

export function projectionFrame(alpha: number, beta: number, dist: number, mode: ProjName, radiusA = 1, radiusB = 1) {
  const points = scaledVerts(radiusA, radiusB).map((p) => project4(rotate4(p, alpha, beta), mode, dist));
  const seen = new Set(points.map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`));
  return { points, unique: seen.size };
}

export type ScaleParams = {
  radiusA: number;
  radiusB: number;
  alpha: number;
  beta: number;
  dist: number;
};

export type Mark = { x: number; y: number; depth: number; kind: "point" | "wall" };

const SCALE_FIELDS = ["radiusA", "radiusB", "alpha", "beta", "dist"] as const;

export function scaledVerts(radiusA: number, radiusB: number): V4[] {
  return Array.from({ length: STEPS * STEPS }, (_, n) => {
    const i = Math.floor(n / STEPS);
    const j = n % STEPS;
    return duoprismVertex(i, j, radiusA, radiusB);
  });
}

export function hexMeasures(radius: number) {
  return {
    side: hexSide(radius),
    apothem: apothem(radius),
    pointToPoint: radius * 2,
    flatToFlat: apothem(radius) * 2,
  };
}

export function encodeScale(params: ScaleParams): Uint8Array {
  const out = new Uint8Array(SCALE_FIELDS.length * 8);
  const view = new DataView(out.buffer);
  SCALE_FIELDS.forEach((key, index) => view.setFloat64(index * 8, params[key], true));
  return out;
}

export function decodeScale(bytes: Uint8Array): ScaleParams {
  if (bytes.length !== SCALE_FIELDS.length * 8) {
    throw new Error("The file is the five scale parameters, 40 bytes");
  }
  const copy = bytes.slice();
  const view = new DataView(copy.buffer);
  const out = {} as ScaleParams;
  SCALE_FIELDS.forEach((key, index) => {
    out[key] = view.getFloat64(index * 8, true);
  });
  for (const key of SCALE_FIELDS) {
    if (!Number.isFinite(out[key])) throw new Error("A scale parameter is not a number");
  }
  return out;
}

export function perspectiveMarks(params: ScaleParams): Mark[] {
  const verts = scaledVerts(params.radiusA, params.radiusB);
  const marks: Mark[] = [];
  for (const vert of verts) {
    const at = project4(rotate4(vert, params.alpha, params.beta), "perspective", params.dist);
    marks.push({ ...at, kind: "point" });
  }
  for (const [a, b] of HYPER_EDGES) {
    const from = verts[a]!;
    const to = verts[b]!;
    const mid = {
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
      z: (from.z + to.z) / 2,
      w: (from.w + to.w) / 2,
    };
    const at = project4(rotate4(mid, params.alpha, params.beta), "perspective", params.dist);
    marks.push({ ...at, kind: "wall" });
  }
  return marks;
}

export function markSpace(marks: Mark[]) {
  let min = Infinity;
  for (let i = 0; i < marks.length; i += 1) {
    for (let j = i + 1; j < marks.length; j += 1) {
      const d = Math.hypot(marks[i]!.x - marks[j]!.x, marks[i]!.y - marks[j]!.y);
      if (d > 0 && d < min) min = d;
    }
  }
  const module = min / (Math.SQRT2 * 4);
  const touch = module * Math.SQRT2;
  let overlaps = 0;
  for (let i = 0; i < marks.length; i += 1) {
    for (let j = i + 1; j < marks.length; j += 1) {
      const d = Math.hypot(marks[i]!.x - marks[j]!.x, marks[i]!.y - marks[j]!.y);
      if (d < touch) overlaps += 1;
    }
  }
  return {
    points: marks.filter((mark) => mark.kind === "point").length,
    walls: marks.filter((mark) => mark.kind === "wall").length,
    min,
    module,
    overlaps,
  };
}
