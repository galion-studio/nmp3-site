import { useEffect, useRef } from "react";
import type { Voxel } from "@/lib/sparse";

export function SparsePlot({ voxels }: { voxels: Voxel[] }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const width = canvas.clientWidth || 640;
    const height = 300;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#1c1a16";
    ctx.fillRect(0, 0, width, height);
    if (voxels.length === 0) {
      ctx.fillStyle = "#a39888";
      ctx.font = "14px 'IBM Plex Mono', monospace";
      ctx.fillText("No cells", 16, 28);
      return;
    }

    let minX = 0;
    let minY = 0;
    let minZ = 0;
    let maxX = 0;
    let maxY = 0;
    let maxZ = 0;
    for (const p of voxels) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      minZ = Math.min(minZ, p.z);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
      maxZ = Math.max(maxZ, p.z);
    }
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const spanZ = Math.max(1, maxZ - minZ);
    const project = (x: number, y: number, z: number) => {
      const nx = (x - minX) / spanX;
      const ny = (y - minY) / spanY;
      const nz = (z - minZ) / spanZ;
      return {
        x: (nx - nz) * width * 0.34 + width * 0.5,
        y: (nx + nz) * height * 0.2 - ny * height * 0.46 + height * 0.78,
      };
    };
    const corners: [number, number, number][] = [
      [minX, minY, minZ],
      [maxX, minY, minZ],
      [maxX, minY, maxZ],
      [minX, minY, maxZ],
      [minX, maxY, minZ],
      [maxX, maxY, minZ],
      [maxX, maxY, maxZ],
      [minX, maxY, maxZ],
    ];
    const edges: [number, number][] = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 4],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ];
    ctx.strokeStyle = "#3a342b";
    ctx.lineWidth = 1.5;
    for (const [a, b] of edges) {
      const p = project(...corners[a]);
      const q = project(...corners[b]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    for (const cell of voxels) {
      const p = project(cell.x, cell.y, cell.z);
      ctx.fillStyle = "#d4a054";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [voxels]);

  return (
    <div className="mt-4 overflow-hidden rounded-card border border-line bg-surface">
      <canvas ref={ref} className="block h-[300px] w-full" aria-label="Wire box from the origin to the stored cells" />
      <p className="border-t border-line px-4 py-3 text-sm text-muted">
        The wire is the empty span. The brass mark is a stored cell. Nothing else in that box is allocated.
      </p>
    </div>
  );
}
