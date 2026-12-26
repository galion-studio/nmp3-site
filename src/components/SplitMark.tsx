import { useEffect, useRef } from "react";

const BRASS = "#d4a054";
const FULL = 397333;
const LAST = 110487;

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

  const pad = 16;
  const gap = 6;
  const inner = Math.max(1, width - pad * 2);
  const bar = (height - pad * 2 - gap * 5) / 6;
  ctx.fillStyle = BRASS;
  for (let i = 0; i < 6; i += 1) {
    const y = pad + i * (bar + gap);
    const w = i < 5 ? inner : inner * (LAST / FULL);
    ctx.fillRect(pad, y, Math.max(2, w), Math.max(2, bar));
  }
}

export function SplitMark() {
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
