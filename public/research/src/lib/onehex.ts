import { apothem, hexCorner, hexSide } from "@/lib/geom";

export type OneHex = {
  radius: number;
  height: number;
  corners: { x: number; y: number }[];
  side: number;
  apothem: number;
  formulaSide: number;
  formulaApothem: number;
  vertices: number;
  edges: number;
  faces: number;
  euler: number;
};

/** One regular hexagon. The prism is this polygon extruded. Height equals the radius, so the upright edge equals the side. */
export function oneHexagon(radius: number): OneHex {
  const corners = Array.from({ length: 6 }, (_, k) => hexCorner(k, radius));
  const a = corners[0]!;
  const b = corners[1]!;
  const side = Math.hypot(a.x - b.x, a.y - b.y);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return {
    radius,
    height: radius,
    corners,
    side,
    apothem: Math.hypot(mid.x, mid.y),
    formulaSide: hexSide(radius),
    formulaApothem: apothem(radius),
    vertices: 12,
    edges: 18,
    faces: 8,
    euler: 2,
  };
}
