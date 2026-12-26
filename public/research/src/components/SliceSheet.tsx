import { useEffect, useRef } from "react";
import { bondChain, hexAngle, sheetPitch } from "@/lib/geom";
import { loadRoof, localRoof, readRoof, type RoofCell } from "@/lib/roof";

const PAD = 28;

function shade(h: number): string {
  const t = Math.min(1, Math.max(0, h));
  const mix = (dark: number, light: number) => Math.round(dark + (light - dark) * t);
  return `rgb(${mix(26, 243)}, ${mix(18, 234)}, ${mix(8, 220)})`;
}

function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const theta = hexAngle(i);
    const px = x + Math.cos(theta) * radius;
    const py = y + Math.sin(theta) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

type Placed = { x: number; y: number; cell: RoofCell };

function fit(points: Placed[], width: number, height: number) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  const scale = Math.min((width - PAD * 2) / spanX, (height - PAD * 2) / spanY);
  const ox = (width - spanX * scale) / 2 - minX * scale;
  const oy = (height - spanY * scale) / 2 - minY * scale;
  return { scale, ox, oy };
}

function surface(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; width: number; height: number } | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width < 2 || height < 2) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#1a140f";
  ctx.fillRect(0, 0, width, height);
  return { ctx, width, height };
}

function paintHexes(ctx: CanvasRenderingContext2D, points: Placed[], scale: number, ox: number, oy: number) {
  const radius = scale * 0.96;
  for (const point of points) {
    hexPath(ctx, ox + point.x * scale, oy + point.y * scale, radius);
    ctx.fillStyle = shade(point.cell.h);
    ctx.fill();
    ctx.strokeStyle = "#3a342b";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function paintBond(ctx: CanvasRenderingContext2D, points: Placed[], scale: number, ox: number, oy: number) {
  const bond = bondChain(0, 0);
  const radius = scale * 0.96;
  const locate = (q: number, r: number) => points.find((point) => point.cell.q === q && point.cell.r === r);
  const strokeCell = (point: Placed | undefined) => {
    if (!point) return;
    hexPath(ctx, ox + point.x * scale, oy + point.y * scale, radius);
    ctx.strokeStyle = "#d4a054";
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  strokeCell(locate(0, 0));
  const ring: Placed[] = [];
  for (const neighbor of bond.neighbors) {
    const point = locate(neighbor.q, neighbor.r);
    if (!point) return;
    ring.push(point);
    strokeCell(point);
  }
  ctx.beginPath();
  for (let i = 0; i < ring.length; i += 1) {
    const point = ring[i]!;
    const x = ox + point.x * scale;
    const y = oy + point.y * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = "#d4a054";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function paintSlice(canvas: HTMLCanvasElement, cells: RoofCell[]) {
  const view = surface(canvas);
  if (!view) return;
  const sheet = cells.filter((cell) => cell.u === 0);
  if (sheet.length === 0) return;
  const points = sheet.map((cell) => ({ x: cell.x, y: cell.y, cell }));
  const { scale, ox, oy } = fit(points, view.width, view.height);
  paintHexes(view.ctx, points, scale, ox, oy);
  paintBond(view.ctx, points, scale, ox, oy);
}

function paintStack(canvas: HTMLCanvasElement, cells: RoofCell[]) {
  const view = surface(canvas);
  if (!view) return;
  if (cells.length === 0) return;
  const pitch = sheetPitch(7);
  const points = cells.map((cell) => ({ x: cell.x, y: cell.y + cell.u * pitch, cell }));
  const { scale, ox, oy } = fit(points, view.width, view.height);
  const at = (point: Placed) => ({ x: ox + point.x * scale, y: oy + point.y * scale });
  view.ctx.strokeStyle = "#3a342b";
  view.ctx.lineWidth = 1;
  for (const point of points) {
    const above = points.find(
      (other) => other.cell.q === point.cell.q && other.cell.r === point.cell.r && other.cell.u === point.cell.u + 1,
    );
    if (!above) continue;
    const a = at(point);
    const b = at(above);
    view.ctx.beginPath();
    view.ctx.moveTo(a.x, a.y);
    view.ctx.lineTo(b.x, b.y);
    view.ctx.stroke();
  }
  paintHexes(view.ctx, points, scale, ox, oy);
  paintStar(view.ctx, points, scale, ox, oy);
}

function paintStar(ctx: CanvasRenderingContext2D, points: Placed[], scale: number, ox: number, oy: number) {
  const bond = bondChain(0, 0);
  const keys = new Set(["0,0", ...bond.neighbors.map((cell) => `${cell.q},${cell.r}`)]);
  const radius = scale * 0.96;
  for (const point of points) {
    if (!keys.has(`${point.cell.q},${point.cell.r}`)) continue;
    hexPath(ctx, ox + point.x * scale, oy + point.y * scale, radius);
    ctx.strokeStyle = "#d4a054";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (const u of [-1, 0, 1]) {
    ctx.beginPath();
    bond.neighbors.forEach((neighbor, index) => {
      const point = points.find(
        (item) => item.cell.q === neighbor.q && item.cell.r === neighbor.r && item.cell.u === u,
      );
      if (!point) return;
      const x = ox + point.x * scale;
      const y = oy + point.y * scale;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = "#d4a054";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export function SliceSheet({ w }: { w: number }) {
  const sliceRef = useRef<HTMLCanvasElement>(null);
  const stackRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const slice = sliceRef.current;
    const stack = stackRef.current;
    if (!slice || !stack) return;
    let stop = false;
    let cells = localRoof(w).cells;

    const paint = () => {
      paintSlice(slice, cells);
      paintStack(stack, cells);
    };
    paint();

    loadRoof()
      .then((wasm) => {
        if (stop) return;
        try {
          cells = readRoof(wasm, w).cells;
        } catch {
          cells = localRoof(w).cells;
        }
        paint();
      })
      .catch(() => {
        if (stop) return;
        cells = localRoof(w).cells;
        paint();
      });

    const observer = new ResizeObserver(paint);
    observer.observe(slice);
    observer.observe(stack);
    return () => {
      stop = true;
      observer.disconnect();
    };
  }, [w]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <figure className="rounded-card border border-line bg-surface p-3">
        <figcaption>
          <h2 className="text-lg font-semibold">2D slice</h2>
          <p className="mt-1 text-sm text-muted">The slice is u = 0, 169 cells, and the brass loop is the center's bond chain, 6 of those cells.</p>
        </figcaption>
        <canvas ref={sliceRef} className="mt-3 aspect-square w-full rounded-card border border-line" aria-label="2D slice" />
      </figure>
      <figure className="rounded-card border border-line bg-surface p-3">
        <figcaption>
          <h2 className="text-lg font-semibold">Sheet, all layers</h2>
          <p className="mt-1 text-sm text-muted">Three copies of the bond chain, one on each layer. The star is 21 cells. The sheet is 507.</p>
        </figcaption>
        <canvas
          ref={stackRef}
          className="mt-3 aspect-square w-full rounded-card border border-line"
          aria-label="Sheet, all layers"
        />
      </figure>
    </div>
  );
}
