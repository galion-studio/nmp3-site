import { useEffect, useRef } from "react";

const BRASS = "#d4a054";
const PAD = 16;
const GAP = 16;
const LABEL_GAP = 12;
const LABELS = ["PAR1", "PAR2"] as const;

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
  ctx.font = "12px 'IBM Plex Mono', monospace";

  const labelW = Math.max(...LABELS.map((label) => ctx.measureText(label).width));
  const innerH = height - PAD * 2 - GAP;
  const barH = innerH / LABELS.length;
  const barX = PAD + labelW + LABEL_GAP;
  const barW = width - PAD - barX;

  if (barH >= 8 && barW >= 24) {
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    LABELS.forEach((label, index) => {
      const y = PAD + index * (barH + GAP);
      ctx.fillRect(barX, y, barW, barH);
      ctx.fillText(label, PAD, y + barH / 2);
    });
    return;
  }

  const labelH = 16;
  const underGap = 6;
  const rowGap = 12;
  const rowH = (height - PAD * 2 - rowGap) / LABELS.length;
  const shortH = rowH - labelH - underGap;
  const shortW = Math.min(72, Math.max(0, width - PAD * 2));
  if (shortH < 4 || shortW < 8) return;

  const x = (width - shortW) / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  LABELS.forEach((label, index) => {
    const y = PAD + index * (rowH + rowGap);
    ctx.fillRect(x, y, shortW, shortH);
    ctx.fillText(label, x + shortW / 2, y + shortH + underGap);
  });
}

export function ParityMark() {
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
