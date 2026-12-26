import { useEffect, useRef } from "react";
import { diskCount, hexCorner } from "@/lib/geom";
import { latticeNodes } from "@/lib/hex4";
import type { CollectionKind } from "@/lib/landing-collections";

const BRASS = "#d4a054";
const RING = "#3a342b";

const disk = diskCount(7);
const sheet = latticeNodes().length;
const sectors = disk * 3;

function barsFor(kind: CollectionKind): { label: string; value: number }[] {
  if (kind === "ladder") {
    return [
      { label: "cell", value: 1 },
      { label: "slice", value: disk },
      { label: "sheet", value: sheet },
      { label: "sectors", value: sectors },
    ];
  }
  if (kind === "package") {
    return [
      { label: "0", value: 1 },
      { label: "1", value: 1 },
      { label: "2", value: 1 },
    ];
  }
  if (kind === "record") {
    return [
      { label: "map", value: 744 },
      { label: "field", value: 16 + sheet * 32 },
      { label: "roof", value: 28 + sheet * 40 },
      { label: "ladder", value: 44 + (1 + disk + sheet + sectors) * 32 },
    ];
  }
  return [];
}

function paintCell(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const radius = Math.min(28, height * 0.28);
  const cx = width / 2;
  const cy = height * 0.42;
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 1.5;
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
  ctx.fillStyle = BRASS;
  ctx.font = "12px 'IBM Plex Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("0", cx, cy + radius + 8);
}

function paintBars(ctx: CanvasRenderingContext2D, width: number, height: number, kind: CollectionKind) {
  const bars = barsFor(kind);
  const max = Math.max(...bars.map((bar) => bar.value));
  const gap = 8;
  const labelH = 18;
  const top = 8;
  const inner = width - 16;
  const slot = (inner - gap * (bars.length - 1)) / bars.length;
  ctx.font = "11px 'IBM Plex Mono', monospace";
  ctx.textAlign = "center";
  bars.forEach((bar, index) => {
    const x = 8 + index * (slot + gap);
    const h = Math.max(10, ((height - top - labelH - 8) * bar.value) / max);
    const y = height - labelH - h;
    ctx.fillStyle = RING;
    ctx.fillRect(x, top, slot, height - top - labelH);
    ctx.fillStyle = BRASS;
    ctx.fillRect(x, y, slot, h);
    ctx.textBaseline = "bottom";
    ctx.fillText(String(Math.round(bar.value)), x + slot / 2, y - 2);
    ctx.textBaseline = "alphabetic";
    ctx.fillText(bar.label, x + slot / 2, height - 14);
  });
}

function paint(canvas: HTMLCanvasElement, kind: CollectionKind) {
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
  if (kind === "cell") paintCell(ctx, width, height);
  else paintBars(ctx, width, height, kind);
}

export function CollectionMark({ kind }: { kind: CollectionKind }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => paint(canvas, kind);
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [kind]);

  return <canvas ref={ref} className="block w-full" style={{ height: 96 }} aria-hidden="true" />;
}
