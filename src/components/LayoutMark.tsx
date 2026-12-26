import { useEffect, useRef } from "react";

const BRASS = "#d4a054";
const PAD = 16;
const FONT = 13;

const ROWS = [
  "NMPK header  84",
  "chunk table  8 × n",
  "gzip body",
  "PAR1  8 + width",
  "PAR2  8 + width",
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

export function LayoutMark() {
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
