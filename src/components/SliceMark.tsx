import { useEffect, useRef } from "react";
import { axial } from "@/lib/geom";
import { hexDisk } from "@/lib/hex4";

const BRASS = "#d4a054";
const INK = "#3a342b";
const PAD = 16;
const cells = hexDisk(7);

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

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const points = cells.map((cell) => {
    const point = axial(cell.q, cell.r);
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
    return { q: cell.q, r: cell.r, x: point.x, y: point.y };
  });

  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const font = 12;
  const gap = 8;
  const availW = width - PAD * 2;
  const availH = height - PAD * 2 - gap - font;
  if (availW <= 0 || availH <= 0) return;

  const scale = Math.min(availW / spanX, availH / spanY);
  const diskW = spanX * scale;
  const diskH = spanY * scale;
  const left = PAD + (availW - diskW) / 2;
  const top = PAD + (availH - diskH) / 2;
  const atX = (x: number) => left + (x - minX) * scale;
  const atY = (y: number) => top + (y - minY) * scale;
  const step = Math.sqrt(3) * scale;
  const small = Math.min(2, Math.max(0.8, step * 0.15));
  const center = Math.min(4, Math.max(small + 0.6, step * 0.3));

  for (const point of points) {
    if (point.q === 0 && point.r === 0) continue;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(atX(point.x), atY(point.y), small, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.arc(atX(0), atY(0), center, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = "12px 'IBM Plex Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("169", width / 2, top + diskH + gap);
}

export function SliceMark() {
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
