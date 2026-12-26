import { useEffect, useRef } from "react";

const BRASS = "#d4a054";
const PAD = 12;
const FONT = 12;

const ROWS = [
  "0   NMPK   4",
  "4   version 1, radius 7, sectors 3, 0",
  "8   raw length   4",
  "12  gzip length   4",
  "16  chunk count   2",
  "18  sector count   2",
  "20  raw SHA-256   32",
  "52  gzip SHA-256   32",
] as const;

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

  ctx.fillStyle = BRASS;
  ctx.font = `${FONT}px 'IBM Plex Mono', monospace`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  const count = ROWS.length;
  const pitch = (height - PAD * 2 - FONT) / (count - 1);
  for (let index = 0; index < count; index += 1) {
    ctx.fillText(ROWS[index], PAD, PAD + index * pitch);
  }
}

export function HeaderMark() {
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

  return <canvas ref={ref} className="block w-full" style={{ height: 220 }} />;
}
