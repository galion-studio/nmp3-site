import { useEffect, useRef } from "react";

const BRASS = "#d4a054";
const HEIGHTS = [0, -1, 1, 0, -1, 1] as const;
const PAD = 12;
const GAP = 12;
const FONT = 12;

function heightLabel(u: number): string {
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

  const count = HEIGHTS.length;
  const slot = (width - PAD * 2 - GAP * (count - 1)) / count;
  const barTop = PAD + FONT + GAP;
  const barH = height - PAD - FONT - GAP - barTop;
  if (slot <= 0 || barH <= 0) return;

  ctx.fillStyle = BRASS;
  ctx.font = `${FONT}px 'IBM Plex Mono', monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  for (let index = 0; index < count; index += 1) {
    const x = PAD + index * (slot + GAP);
    const cx = x + slot / 2;
    ctx.fillText(String(index), cx, PAD);
    ctx.fillRect(x, barTop, slot, barH);
    ctx.fillText(heightLabel(HEIGHTS[index] ?? 0), cx, height - PAD - FONT);
  }
}

export function SectorMapMark() {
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
