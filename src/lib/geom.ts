// The seven proofs, as the functions the drawings call.
// A change here has to keep every claim on the Math page true.

export type Vec2 = { x: number; y: number };
export type Vec4 = { x: number; y: number; z: number; w: number };

/** Shared corner angle. The prism and both planes of the product use this, not a second hexagon. */
export function hexAngle(k: number): number {
  return -Math.PI / 2 + (k * Math.PI) / 3;
}

/** Claim 1. Vertex k of a regular hexagon with circumradius R. */
export function hexCorner(k: number, radius: number): Vec2 {
  const angle = hexAngle(k);
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

/** Claim 1. Chord of 60°: 2 R sin(π/6) = R. */
export function hexSide(radius: number): number {
  return 2 * radius * Math.sin(Math.PI / 6);
}

/** Claim 2. Distance from center to the middle of a side: R cos(π/6) = R √3 / 2. */
export function apothem(radius: number): number {
  return radius * Math.cos(Math.PI / 6);
}

/** Claim 3. Axial (q, r) to the plane. Six neighbors land at distance √3. */
export function axial(q: number, r: number): Vec2 {
  return { x: Math.sqrt(3) * (q + r / 2), y: (3 / 2) * r };
}

/** Claim 3. Cells in a hex disk of radius n. */
export function diskCount(radius: number): number {
  return 3 * radius * (radius + 1) + 1;
}

/** Distance between sheet centers. The disk spans 3n in y, plus a gap of 2 so the caps do not touch. */
export function sheetPitch(radius: number): number {
  return 3 * radius + 2;
}

/** One cell's chain. The vector is the plane point. u steps by +1. The pitch is not this step. */
export function cellChain(q: number, r: number): { x: number; y: number; u: [number, number, number]; step: number } {
  const point = axial(q, r);
  const u: [number, number, number] = [-1, 0, 1];
  return { x: point.x, y: point.y, u, step: u[1] - u[0] };
}

/** Plane chain around one cell. Six neighbor steps. Not the u-chain and not the disk. */
export function bondChain(q: number, r: number): {
  neighbors: { q: number; r: number }[];
  vectors: Vec2[];
  sum: Vec2;
} {
  const steps: [number, number][] = [
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ];
  const neighbors = steps.map(([dq, dr]) => ({ q: q + dq, r: r + dr }));
  const vectors = steps.map(([dq, dr]) => axial(dq, dr));
  const sum = vectors.reduce((acc, vector) => ({ x: acc.x + vector.x, y: acc.y + vector.y }), { x: 0, y: 0 });
  return { neighbors, vectors, sum };
}

/** Claim 5. One vertex of the product of two hexagons. i and j are 0…5. */
export function duoprismVertex(i: number, j: number, radiusA: number, radiusB: number): Vec4 {
  const a = hexAngle(i);
  const b = hexAngle(j);
  return {
    x: radiusA * Math.cos(a),
    y: radiusA * Math.sin(a),
    z: radiusB * Math.cos(b),
    w: radiusB * Math.sin(b),
  };
}

/** Claim 6. Turn in the XZ plane, then in the YW plane. Length in each plane stays put. */
export function spin(x: number, y: number, z: number, w: number, alpha: number, beta: number): Vec4 {
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  const cb = Math.cos(beta);
  const sb = Math.sin(beta);
  return {
    x: x * ca - z * sa,
    y: y * cb - w * sb,
    z: x * sa + z * ca,
    w: y * sb + w * cb,
  };
}

/** Claim 7. k = distance / (distance − w). At w = 0 this is 1. */
export function perspectiveK(dist: number, w: number): number {
  const denom = dist - w;
  return denom === 0 ? 1 : dist / denom;
}
