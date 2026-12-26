import { useEffect, useRef } from "react";
import { CHUNK } from "@/lib/catalog";

const COUNT = 2097152 / CHUNK;
const COLS = 8;
const ROWS = 4;
const SECTOR = ["#d4a054", "#a39888", "#8faf72"] as const;
const GAP = 1;
const PAD = 12;
const CAPTION = 22;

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

  const availW = width - PAD * 2;
  const availH = height - CAPTION - PAD * 2;
  if (availW <= 0 || availH <= 0) return;

  const size = Math.min(
    (availW - GAP * (COLS - 1)) / COLS,
    (availH - GAP * (ROWS - 1)) / ROWS,
  );
  if (size <= 0) return;

  const gridW = COLS * size + GAP * (COLS - 1);
  const gridH = ROWS * size + GAP * (ROWS - 1);
  const originX = PAD + (availW - gridW) / 2;
  const originY = PAD + (availH - gridH) / 2;

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const n = row * COLS + col;
      const x = originX + col * (size + GAP);
      const y = originY + row * (size + GAP);
      ctx.fillStyle = SECTOR[n % 3];
      ctx.fillRect(x, y, size, size);
    }
  }

  ctx.fillStyle = SECTOR[0];
  ctx.font = "12px 'IBM Plex Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${COUNT} × ${CHUNK.toLocaleString("en-US")}`, width / 2, height - CAPTION / 2);
}

export function ChunkMark() {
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
