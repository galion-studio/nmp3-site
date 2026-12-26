import { useEffect, useRef } from "react";
import { bondChain, hexAngle } from "@/lib/geom";
import { loadRoof, localRoof, readLadder, type RoofCell } from "@/lib/roof";

/** Same order as sectorPad: 0 is u 0, 1 is u −1, 2 is u 1. */
const SECTORS = [
  { u: 0, label: "Sector 0 · u 0" },
  { u: -1, label: "Sector 1 · u −1" },
  { u: 1, label: "Sector 2 · u 1" },
] as const;

function paint(canvas: HTMLCanvasElement, cells: RoofCell[]) {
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
  if (cells.length === 0) return;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of cells) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const pad = 28;
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
  const ox = (width - spanX * scale) / 2 - minX * scale;
  const oy = (height - spanY * scale) / 2 - minY * scale;

  for (const p of cells) {
    const sx = ox + p.x * scale;
    const sy = oy + p.y * scale;
    const radius = scale * 0.96;
    const t = Math.min(1, Math.max(0, p.h));
    const chan = (dark: number, light: number) => Math.round(dark + (light - dark) * t);
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const theta = hexAngle(i);
      const x = sx + Math.cos(theta) * radius;
      const y = sy + Math.sin(theta) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgb(${chan(26, 243)}, ${chan(18, 234)}, ${chan(8, 220)})`;
    ctx.fill();
    ctx.strokeStyle = "#3a342b";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const bond = bondChain(0, 0);
  const ring = new Set(["0,0", ...bond.neighbors.map((cell) => `${cell.q},${cell.r}`)]);
  const radius = scale * 0.96;
  ctx.strokeStyle = "#d4a054";
  ctx.lineWidth = 2;
  for (const p of cells) {
    if (!ring.has(`${p.q},${p.r}`)) continue;
    const sx = ox + p.x * scale;
    const sy = oy + p.y * scale;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const theta = hexAngle(i);
      const x = sx + Math.cos(theta) * radius;
      const y = sy + Math.sin(theta) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.beginPath();
  bond.neighbors.forEach((neighbor, index) => {
    const p = cells.find((cell) => cell.q === neighbor.q && cell.r === neighbor.r);
    if (!p) return;
    const x = ox + p.x * scale;
    const y = oy + p.y * scale;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
}

export function SectorRow({ w }: { w: number }) {
  const ref0 = useRef<HTMLCanvasElement>(null);
  const ref1 = useRef<HTMLCanvasElement>(null);
  const ref2 = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvases = [ref0.current, ref1.current, ref2.current];
    let stop = false;

    const localDisks = (): RoofCell[][] => {
      const cells = localRoof(w).cells;
      return SECTORS.map((sector) => cells.filter((cell) => cell.u === sector.u));
    };

    let disks = localDisks();

    const draw = (next: RoofCell[][]) => {
      disks = next;
      next.forEach((cells, index) => {
        const canvas = canvases[index];
        if (canvas) paint(canvas, cells);
      });
    };

    draw(disks);

    loadRoof()
      .then((wasm) => {
        if (stop) return;
        try {
          const ladder = readLadder(wasm, w);
          draw([ladder.sectors[0] ?? [], ladder.sectors[1] ?? [], ladder.sectors[2] ?? []]);
        } catch {
          if (!stop) draw(localDisks());
        }
      })
      .catch(() => {
        if (!stop) draw(localDisks());
      });

    const observer = new ResizeObserver(() => {
      draw(disks);
    });
    for (const canvas of canvases) if (canvas) observer.observe(canvas);

    return () => {
      stop = true;
      observer.disconnect();
    };
  }, [w]);

  const refs = [ref0, ref1, ref2];

  return (
    <section className="mt-4 rounded-card border border-line bg-surface p-4">
      <h2 className="text-lg font-semibold">Sector</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        A sector is 169 cells, one sheet. The brass loop is that sector's 7 cells of the star. A bond stays in the sector. A step in u leaves it. Sector 0 is u 0, sector 1 is u −1, sector 2 is u 1.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {SECTORS.map((sector, index) => (
          <figure key={sector.label}>
            <figcaption className="text-sm text-muted">{sector.label}</figcaption>
            <canvas
              ref={refs[index]}
              className="mt-2 aspect-square w-full rounded-card border border-line bg-[#1a140f]"
              aria-label={sector.label}
            />
          </figure>
        ))}
      </div>
    </section>
  );
}
