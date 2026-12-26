import { useEffect, useRef } from "react";
import { cellChain, hexCorner } from "@/lib/geom";

const STROKE = "#d4a054";

function labelOf(u: number): string {
  return u < 0 ? `−${Math.abs(u)}` : String(u);
}

function paint(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width < 2 || height < 2) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const layers = cellChain(0, 0).u;
  const count = layers.length;
  const padX = 8;
  const padY = 4;
  const labelGap = 4;
  const labelH = 14;
  const slot = (height - padY * 2) / count;
  const radius = Math.max(
    2,
    Math.min((slot - labelGap - labelH) / 2, (width - padX * 2) / Math.sqrt(3)),
  );

  ctx.strokeStyle = STROKE;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = STROKE;
  ctx.font = "12px 'IBM Plex Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  const cx = width / 2;
  const group = radius * 2 + labelGap + labelH;
  const slack = Math.max(0, slot - group);

  layers.forEach((u, index) => {
    const cy = padY + index * slot + slack / 2 + radius;
    ctx.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const corner = hexCorner(k, radius);
      const x = cx + corner.x;
      const y = cy + corner.y;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillText(labelOf(u), cx, cy + radius + labelGap);
  });
}

export function SheetMark() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => paint(canvas);
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return <canvas ref={ref} className="block w-full" style={{ height: 180 }} />;
}
