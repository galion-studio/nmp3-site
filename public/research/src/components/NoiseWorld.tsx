import { useEffect, useRef } from "react";
import { hexAngle } from "@/lib/geom";
import { loadRoof, localRoof, readField, readRoof, type RoofCell } from "@/lib/roof";

export function NoiseWorld({ w }: { w: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let stop = false;

    const paint = (cells: RoofCell[]) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const width = canvas.clientWidth || 960;
      const height = canvas.clientHeight || 420;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#1a140f";
      ctx.fillRect(0, 0, width, height);
      const sheet = cells.filter((p) => p.u === 0);
      if (sheet.length === 0) return;

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of sheet) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
      const pad = 28;
      const scale = Math.min((width - pad * 2) / Math.max(0.001, maxX - minX), (height - pad * 2) / Math.max(0.001, maxY - minY));
      const ox = (width - (maxX - minX) * scale) / 2 - minX * scale;
      const oy = (height - (maxY - minY) * scale) / 2 - minY * scale;

      for (const p of sheet) {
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
        ctx.fillStyle = `rgb(${chan(0x1a, 0xf3)}, ${chan(0x12, 0xea)}, ${chan(0x08, 0xdc)})`;
        ctx.fill();
        ctx.strokeStyle = "#3a342b";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    const drawWasm = () =>
      loadRoof().then((wasm) => {
        if (stop) return;
        try {
          paint(readField(wasm, w).cells);
        } catch {
          paint(readRoof(wasm, w).cells);
        }
      });

    const drawLocal = () => paint(localRoof(w).cells);
    drawLocal();

    drawWasm().catch(() => {
      if (!stop) drawLocal();
    });

    const observer = new ResizeObserver(() => {
      drawWasm().catch(() => {
        if (!stop) drawLocal();
      });
    });
    observer.observe(canvas);
    return () => {
      stop = true;
      observer.disconnect();
    };
  }, [w]);

  return (
    <canvas ref={ref} className="block h-72 w-full bg-[#1a140f] sm:h-[28rem]" aria-label="Middle sheet, one flat hex layer" />
  );
}
