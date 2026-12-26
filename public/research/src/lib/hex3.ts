import { hexCorner } from "@/lib/geom";

export type Vec3 = { x: number; y: number; z: number };

const STEPS = 6;

export function prismVertices(radius: number, height: number): Vec3[] {
  const out: Vec3[] = [];
  for (const y of [-height / 2, height / 2]) {
    for (let i = 0; i < STEPS; i += 1) {
      const corner = hexCorner(i, radius);
      out.push({ x: corner.x, y, z: corner.y });
    }
  }
  return out;
}

export function prismEdges(): [number, number][] {
  const edges: [number, number][] = [];
  for (let i = 0; i < STEPS; i += 1) {
    const next = (i + 1) % STEPS;
    edges.push([i, next], [i + STEPS, next + STEPS], [i, i + STEPS]);
  }
  return edges;
}

export function prismFaces(): number[][] {
  const faces: number[][] = [
    [0, 1, 2, 3, 4, 5],
    [6, 7, 8, 9, 10, 11],
  ];
  for (let i = 0; i < STEPS; i += 1) {
    const next = (i + 1) % STEPS;
    faces.push([i, next, next + STEPS, i + STEPS]);
  }
  return faces;
}

export type PrismProof = {
  vertices: number;
  edges: number;
  faces: number;
  hexagons: number;
  rectangles: number;
  euler: number;
  sideMin: number;
  sideMax: number;
  vertical: number;
  apothem: number;
};

function span(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function prismProof(radius: number, height: number): PrismProof {
  const vertices = prismVertices(radius, height);
  const edges = prismEdges();
  const faces = prismFaces();
  let sideMin = Infinity;
  let sideMax = -Infinity;
  let vertical = 0;
  for (const [a, b] of edges) {
    const from = vertices[a]!;
    const to = vertices[b]!;
    const length = span(from, to);
    if (from.y === to.y) {
      sideMin = Math.min(sideMin, length);
      sideMax = Math.max(sideMax, length);
    } else {
      vertical = length;
    }
  }
  return {
    vertices: vertices.length,
    edges: edges.length,
    faces: faces.length,
    hexagons: faces.filter((face) => face.length === 6).length,
    rectangles: faces.filter((face) => face.length === 4).length,
    euler: vertices.length - edges.length + faces.length,
    sideMin,
    sideMax,
    vertical,
    apothem: (radius * Math.sqrt(3)) / 2,
  };
}
