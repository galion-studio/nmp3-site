import { useEffect, useRef } from "react";

const BRASS = "#d4a054";
const LABELS = ["0", "1", "2"] as const;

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

  const gap = 12;
  const padX = 8;
  const top = 8;
  const labelH = 22;
  const count = LABELS.length;
  const slot = Math.max(1, (width - padX * 2 - gap * (count - 1)) / count);
  const barH = Math.max(1, height - top - labelH);

  ctx.fillStyle = BRASS;
  ctx.font = "12px 'IBM Plex Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  for (let index = 0; index < count; index += 1) {
    const x = padX + index * (slot + gap);
    ctx.fillRect(x, top, slot, barH);
    ctx.fillText(LABELS[index], x + slot / 2, top + barH + 6);
  }
}

export function SectorMark() {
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
