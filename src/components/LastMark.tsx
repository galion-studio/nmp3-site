import { useEffect, useRef } from "react";

const BRASS = "#d4a054";
const MUTED = "#a39888";
const RULE = "#3a342b";

const FACTS = [
  { value: "110,487", label: "last bytes" },
  { value: "2,097,152", label: "package" },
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

  const valueSize = 22;
  const labelSize = 12;
  const gap = 8;
  const block = valueSize + gap + labelSize;
  const top = (height - block) / 2;
  const mid = width / 2;

  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  FACTS.forEach((fact, index) => {
    const x = ((index + 0.5) * width) / FACTS.length;
    ctx.fillStyle = BRASS;
    ctx.font = `${valueSize}px 'IBM Plex Mono', monospace`;
    ctx.fillText(fact.value, x, top);
    ctx.fillStyle = MUTED;
    ctx.font = `${labelSize}px 'IBM Plex Mono', monospace`;
    ctx.fillText(fact.label, x, top + valueSize + gap);
  });

  const inset = 28;
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mid, inset);
  ctx.lineTo(mid, height - inset);
  ctx.stroke();
}

export function LastMark() {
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
