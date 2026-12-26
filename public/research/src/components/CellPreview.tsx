import { useEffect, useRef, useState } from "react";
import { axial, cellChain, hexCorner, sheetPitch } from "@/lib/geom";
import { loadRoof, localRoof, readChain, readLadder, type RoofCell } from "@/lib/roof";

const RADIUS = 7;

/** Closed bond walk around the center cell. Not the disk, and not a u-chain. */
const BOND_STEPS: readonly (readonly [number, number])[] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

function clamp(h: number): number {
  return Math.min(1, Math.max(0, h));
}

function shade(h: number): string {
  const t = clamp(h);
  const mix = (dark: number, light: number) => Math.round(dark + (light - dark) * t);
  return `rgb(${mix(26, 243)}, ${mix(18, 234)}, ${mix(8, 220)})`;
}

function pairLayers(cells: RoofCell[]): RoofCell[] {
  return cells.filter((cell) => cell.r === 0 && (cell.q === 0 || cell.q === 1));
}

function formatU(u: number): string {
  const rounded = Math.abs(u - Math.round(u)) < 1e-9 ? Math.round(u) : u;
  return rounded < 0 ? `−${Math.abs(rounded)}` : String(rounded);
}

function formatCoord(n: number): string {
  if (Math.abs(n) < 1e-9) return "0";
  if (Math.abs(Math.abs(n) - Math.sqrt(3)) < 1e-9) return n < 0 ? "−√3" : "√3";
  const text = Math.abs(n).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  return n < 0 ? `−${text}` : text;
}

type ChainPoint = { x: number; y: number; u: readonly number[]; step: number };

function vectorText(chain: ChainPoint): string {
  return `(${formatCoord(chain.x)}, ${formatCoord(chain.y)})`;
}

function neighborText(chain: ChainPoint): string {
  return `x = ${formatCoord(chain.x)}`;
}

function stepText(step: number): string {
  return `${step.toFixed(0)}${Math.abs(step - 1) < 1e-6 ? "" : " ≠ 1"}`;
}

type Proof = {
  layers: number;
  s: number;
  step: number;
  neighborStep: number;
  vector: string;
  neighbor: string;
  byte: number;
  sample: number;
};

function measure(cells: RoofCell[]): Proof {
  const center = cellChain(0, 0);
  const neighbor = cellChain(1, 0);
  const mid = cells.find((cell) => cell.q === 0 && cell.r === 0 && cell.u === 0);
  return {
    layers: center.u.length,
    s: 0,
    step: center.step,
    neighborStep: neighbor.step,
    vector: vectorText(center),
    neighbor: neighborText(neighbor),
    byte: Math.round(clamp(mid?.h ?? 0) * 255),
    sample: mid?.h ?? 0,
  };
}

function project(p: { x: number; y: number; z: number }) {
  return { x: p.x * 0.9 + p.z * 0.45, y: -p.y * 0.9 + p.z * 0.55 };
}

function drawVector(
  ctx: CanvasRenderingContext2D,
  origin: { x: number; y: number },
  scale: number,
  fill: string,
  title: string,
  vector: string,
  showLabels = true,
) {
  const axis = (tip: { x: number; y: number; z: number }, label: string) => {
    const p = project(tip);
    const x = origin.x + p.x * scale;
    const y = origin.y + p.y * scale;
    ctx.strokeStyle = "#3a342b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = "#d4a054";
    ctx.textAlign = "left";
    ctx.fillText(label, x + 3, y + 3);
  };
  axis({ x: 1.35, y: 0, z: 0 }, "x");
  axis({ x: 0, y: 1.35, z: 0 }, "y");
  axis({ x: 0, y: 0, z: 1.35 }, "z");

  ctx.beginPath();
  for (let k = 0; k < 6; k += 1) {
    const corner = hexCorner(k, 1);
    const p = project({ x: corner.x, y: 0, z: corner.y });
    const x = origin.x + p.x * scale;
    const y = origin.y + p.y * scale;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "#d4a054";
  ctx.lineWidth = 2;
  ctx.stroke();
  if (!showLabels) return;
  ctx.fillStyle = "#d4a054";
  ctx.textAlign = "center";
  ctx.fillText(title, origin.x, origin.y + scale * 1.02);
  ctx.fillText(vector, origin.x, origin.y + scale * 1.02 + 15);
}

type BondSpot = {
  x: number;
  y: number;
  minY: number;
  maxY: number;
  corners: { x: number; y: number }[];
};

function bondSpots(origin: { x: number; y: number }, scale: number): BondSpot[] {
  return BOND_STEPS.map(([q, r]) => {
    const at = axial(q, r);
    const corners = Array.from({ length: 6 }, (_, k) => {
      const corner = hexCorner(k, 1);
      const p = project({ x: at.x + corner.x, y: 0, z: at.y + corner.y });
      return { x: origin.x + p.x * scale, y: origin.y + p.y * scale };
    });
    const center = project({ x: at.x, y: 0, z: at.y });
    const ys = corners.map((corner) => corner.y);
    return {
      x: origin.x + center.x * scale,
      y: origin.y + center.y * scale,
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
      corners,
    };
  });
}

function drawBond(ctx: CanvasRenderingContext2D, spots: BondSpot[]) {
  for (const spot of spots) {
    ctx.beginPath();
    spot.corners.forEach((corner, index) => {
      if (index === 0) ctx.moveTo(corner.x, corner.y);
      else ctx.lineTo(corner.x, corner.y);
    });
    ctx.closePath();
    ctx.fillStyle = "#2a231b";
    ctx.fill();
    ctx.strokeStyle = "#d4a054";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  spots.forEach((spot, index) => {
    if (index === 0) ctx.moveTo(spot.x, spot.y);
    else ctx.lineTo(spot.x, spot.y);
  });
  ctx.closePath();
  ctx.strokeStyle = "#f3eadc";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawChain(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  radius: number,
  uValues: readonly number[],
  step: number,
  hOf: (u: number) => number,
) {
  const span = radius * 3.25;
  const start = centerX - ((uValues.length - 1) * span) / 2;
  const halfW = radius * Math.cos(Math.PI / 6);
  uValues.forEach((u, index) => {
    const x = start + index * span;
    ctx.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const corner = hexCorner(k, radius);
      if (k === 0) ctx.moveTo(x + corner.x, y + corner.y);
      else ctx.lineTo(x + corner.x, y + corner.y);
    }
    ctx.closePath();
    ctx.fillStyle = shade(hOf(u));
    ctx.fill();
    ctx.strokeStyle = u === 0 ? "#d4a054" : "#3a342b";
    ctx.lineWidth = u === 0 ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = "#d4a054";
    ctx.textAlign = "center";
    ctx.fillText(`u ${formatU(u)}`, x, y + radius + 16);
    if (index < uValues.length - 1) {
      ctx.strokeStyle = "#d4a054";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + halfW + 4, y);
      ctx.lineTo(x + span - halfW - 4, y);
      ctx.stroke();
      ctx.fillText(`+${step.toFixed(0)}`, x + span / 2, y - 8);
    }
  });
}

export function CellPreview({ w }: { w: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cellsRef = useRef<RoofCell[]>([]);
  const centerURef = useRef(cellChain(0, 0).u);
  const [proof, setProof] = useState<Proof>(() => measure([]));

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let stop = false;

    const paint = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width < 2 || height < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#1a140f";
      ctx.fillRect(0, 0, width, height);
      ctx.font = "12px ui-monospace, monospace";
      ctx.textBaseline = "alphabetic";

      const center = cellChain(0, 0);
      const neighbor = cellChain(1, 0);
      const cells = cellsRef.current;
      const hOf = (q: number, r: number, u: number) =>
        cells.find((cell) => cell.q === q && cell.r === r && Math.abs(cell.u - u) < 1e-6)?.h ?? 0;
      const scale = Math.min(width, height) * 0.072;
      const rightScale = Math.min(width, height) * 0.08;
      const chainRadius = Math.min(width, height) * 0.036;
      const left = { x: width * 0.3, y: height * 0.34 };
      const right = { x: width * 0.76, y: height * 0.3 };
      const spots = bondSpots(left, scale);
      const bondTop = Math.min(...spots.map((spot) => spot.minY));
      const bondBottom = Math.max(...spots.map((spot) => spot.maxY));
      const chainY = Math.min(height - chainRadius - 22, Math.max(height * 0.72, bondBottom + 48));

      drawVector(ctx, left, scale, shade(hOf(0, 0, 0)), "q 0, r 0", vectorText(center), false);
      drawBond(ctx, spots);
      ctx.fillStyle = "#d4a054";
      ctx.textAlign = "center";
      ctx.fillText("q 0, r 0", left.x, Math.max(13, bondTop - 18));
      ctx.fillText(vectorText(center), left.x, Math.max(26, bondTop - 4));
      ctx.fillText("bond chain", left.x, bondBottom + 16);
      ctx.fillText("6", left.x, bondBottom + 30);
      drawVector(ctx, right, rightScale, shade(hOf(1, 0, 0)), "q 1, r 0", neighborText(neighbor));
      drawChain(ctx, left.x, chainY, chainRadius, centerURef.current, center.step, (u) => hOf(0, 0, u));
      drawChain(ctx, right.x, chainY, chainRadius, neighbor.u, neighbor.step, (u) => hOf(1, 0, u));
      ctx.textAlign = "left";
    };

    const show = (cells: RoofCell[], centerU: [number, number, number]) => {
      if (stop) return;
      cellsRef.current = cells;
      centerURef.current = centerU;
      setProof(measure(cells));
      paint();
    };

    const drawLocal = () => {
      const center = cellChain(0, 0);
      show(pairLayers(localRoof(w).cells), center.u);
    };
    drawLocal();
    loadRoof()
      .then((wasm) => {
        if (stop) return;
        const centerU = readChain(wasm, 0, 0).u;
        show(pairLayers(readLadder(wasm, w).sheet), centerU);
      })
      .catch(() => {
        if (!stop) drawLocal();
      });

    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => {
      stop = true;
      observer.disconnect();
    };
  }, [w]);

  return (
    <figure className="rounded-card border border-line bg-surface p-3">
      <figcaption>
        <h2 className="text-lg font-semibold">Cell</h2>
        <p className="mt-1 text-sm text-muted">
          Two cells in the vector space. The layers are a chain, not a stack and not the disk. Center q 0, r 0 has vector {proof.vector}. Around that hex, the bond chain is a closed loop of 6 neighbors. Beside it, q 1, r 0 has vector {proof.neighbor}. Each chain is u −1, then 0, then 1, and the link is +1. q and r stay put. s = −q − r = {proof.s} at the center.
        </p>
      </figcaption>
      <canvas ref={ref} className="mt-3 aspect-square w-full rounded-card border border-line bg-[#1a140f]" aria-label="Center cell q 0 r 0, vector (0, 0), bond chain of 6 neighbors closed around it, chained u -1 to 0 to 1 with step +1 in a row, beside neighbor q 1 r 0 with vector x square root of 3 and the same chain" />
      <dl className="mt-3 grid gap-1 font-mono text-xs text-muted">
        <div className="flex justify-between gap-3"><dt>q + r + s</dt><dd>0</dd></div>
        <div className="flex justify-between gap-3"><dt>Vector</dt><dd>{proof.vector}</dd></div>
        <div className="flex justify-between gap-3"><dt>Neighbor q 1, r 0</dt><dd>{proof.neighbor}</dd></div>
        <div className="flex justify-between gap-3"><dt>Bond chain</dt><dd>6</dd></div>
        <div className="flex justify-between gap-3"><dt>Chain</dt><dd>u −1 → 0 → 1</dd></div>
        <div className="flex justify-between gap-3"><dt>Step</dt><dd>{stepText(proof.step)}</dd></div>
        <div className="flex justify-between gap-3"><dt>Neighbor step</dt><dd>{stepText(proof.neighborStep)}</dd></div>
        <div className="flex justify-between gap-3"><dt>Not the pitch</dt><dd>{sheetPitch(RADIUS)}</dd></div>
        <div className="flex justify-between gap-3"><dt>Middle byte</dt><dd>{proof.byte}</dd></div>
        <div className="flex justify-between gap-3"><dt>h at w {w.toFixed(2)}</dt><dd>{proof.sample.toFixed(4)}</dd></div>
      </dl>
    </figure>
  );
}
