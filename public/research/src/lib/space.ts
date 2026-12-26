// Projections of the hex map.
// 2D keeps the hex plane. 3D adds the sheet axis and a light direction.
// 4D treats the cell's own value as a coordinate and rotates it into view.
// The w slider is time: the same field at another moment.

import { axial } from "@/lib/geom";
import { hexByte, hexValue, latticeNodes, type HexNode } from "@/lib/hex4";

export type AxisMode = "2d" | "3d" | "4d";

export type Vec3 = { x: number; y: number; z: number };

const LIGHT: Vec3 = normalize({ x: 0.35, y: 0.2, z: 1 });
const SQ3 = Math.sqrt(3);

export function plane(q: number, r: number): { x: number; y: number } {
  return axial(q, r);
}

export function place(node: HexNode, w: number): { x: number; y: number; z: number; h: number } {
  const xy = plane(node.q, node.r);
  const h = hexValue(node, w);
  return { x: xy.x, y: xy.y, z: node.u * 2.4, h };
}

export function downhill(node: HexNode, w: number): { x: number; y: number } {
  const here = hexValue(node, w);
  const dq = hexValue({ ...node, q: node.q + 1 }, w) - here;
  const dr = hexValue({ ...node, r: node.r + 1 }, w) - here;
  const stepQ = plane(1, 0);
  const stepR = plane(0, 1);
  return {
    x: -(dq * stepQ.x + dr * stepR.x),
    y: -(dq * stepQ.y + dr * stepR.y),
  };
}

export function normalAt(node: HexNode, w: number): Vec3 {
  const here = hexValue(node, w);
  const e1 = { x: SQ3, y: 0, z: hexValue({ ...node, q: node.q + 1 }, w) - here };
  const e2 = { x: SQ3 / 2, y: 1.5, z: hexValue({ ...node, r: node.r + 1 }, w) - here };
  const n = cross(e1, e2);
  return n.z < 0 ? { x: -n.x, y: -n.y, z: -n.z } : n;
}

export function lambert(normal: Vec3): number {
  const n = normalize(normal);
  return Math.max(0, n.x * LIGHT.x + n.y * LIGHT.y + n.z * LIGHT.z);
}

export function foldValue(z: number, h: number, phi: number): number {
  return z * Math.cos(phi) - h * 2.4 * Math.sin(phi);
}

export function project(
  p: { x: number; y: number; z: number },
  yaw: number,
  dist: number,
): { x: number; y: number; depth: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const x = p.x * c + p.z * s;
  const z = -p.x * s + p.z * c;
  const k = dist / (dist + z);
  return { x: x * k, y: p.y * k, depth: z };
}

export function spaceFile(w: number): Uint8Array {
  const nodes = latticeNodes();
  const out = new Uint8Array(10 + nodes.length);
  out.set([0x53, 0x50, 0x41, 0x43], 0);
  const view = new DataView(out.buffer);
  view.setUint16(4, nodes.length, true);
  view.setFloat32(6, w, true);
  nodes.forEach((node, i) => {
    out[10 + i] = hexByte(node, w);
  });
  return out;
}

export const AXIS_CODE = `function plane(q, r) {
  return { x: Math.sqrt(3) * (q + r / 2), y: 1.5 * r };
}

function lambert(normal, light) {
  const n = normalize(normal);
  return Math.max(0, dot(n, light));
}

function foldValue(z, h, phi) {
  return z * Math.cos(phi) - h * 2.4 * Math.sin(phi);
}

function project(p, yaw, dist) {
  const x = p.x * Math.cos(yaw) + p.z * Math.sin(yaw);
  const z = -p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
  const k = dist / (dist + z);
  return { x: x * k, y: p.y * k, depth: z };
}`;

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}
