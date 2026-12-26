import { useEffect, useRef } from "react";
import { axial, bondChain, cellChain, hexCorner } from "@/lib/geom";

const STROKE = "#d4a054";
const RING = "#3a342b";

type Layout = {
  radius: number;
  halfW: number;
  markR: number;
  span: number;
  ring: number;
};

function labelOf(u: number): string {
  return u < 0 ? `−${Math.abs(u)}` : String(u);
}

function measure(radius: number): Layout {
  const halfW = Math.abs(hexCorner(1, radius).x);
  const markR = Math.min(6, Math.max(3.5, radius * 0.08));
  const gap = Math.max(36, radius * 0.55);
  return {
    radius,
    halfW,
    markR,
    span: halfW + gap + markR,
    ring: radius + Math.max(10, radius * 0.16),
  };
}

function layoutFor(width: number, height: number): Layout {
  const cy = height * 0.46;
  const fits = (item: Layout) =>
    item.span + item.markR + 16 <= width / 2 &&
    cy - item.ring >= 8 &&
    cy + item.radius + 32 <= height;

  const limit = Math.min(78, height * 0.28);
  if (fits(measure(limit))) return measure(limit);

  let lo = 8;
  let hi = limit;
  for (let n = 0; n < 14; n += 1) {
    const mid = (lo + hi) / 2;
    if (fits(measure(mid))) lo = mid;
    else hi = mid;
  }
  return measure(lo);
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

  const chain = cellChain(0, 0);
  const mid = chain.u[1];
  const step = chain.step;
  const cx = width / 2 + chain.x;
  const cy = height * 0.46 + chain.y;
  const layout = layoutFor(width, height);
  const corners = [0, 1, 2, 3, 4, 5].map((k) => hexCorner(k, layout.radius));

  ctx.lineCap = "round";
  ctx.lineJoin = "miter";
  ctx.font = "14px 'IBM Plex Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = STROKE;

  ctx.strokeStyle = RING;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, layout.ring, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = STROKE;
  ctx.lineWidth = 1.25;
  for (let i = 0; i < chain.u.length - 1; i += 1) {
    const a = chain.u[i] ?? mid;
    const b = chain.u[i + 1] ?? mid;
    const x0 = cx + (a - mid) * layout.span;
    const x1 = cx + (b - mid) * layout.span;
    const from = x0 + (a === mid ? layout.halfW : layout.markR) + 7;
    const to = x1 - (b === mid ? layout.halfW : layout.markR) - 7;
    ctx.beginPath();
    ctx.moveTo(from, cy);
    ctx.lineTo(to, cy);
    ctx.stroke();
    ctx.textBaseline = "bottom";
    ctx.fillText(`+${step}`, (from + to) / 2, cy - 8);
  }

  for (const u of chain.u) {
    const x = cx + (u - mid) * layout.span;
    if (u === mid) {
      ctx.beginPath();
      corners.forEach((corner, k) => {
        const px = x + corner.x;
        const py = cy + corner.y;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.lineWidth = 1.5;
      ctx.arc(x, cy, layout.markR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.textBaseline = "top";
    ctx.fillText(labelOf(u), x, cy + layout.radius + 14);
  }

  const bond = bondChain(0, 0);
  const stepLen = Math.hypot(axial(1, 0).x, axial(1, 0).y);
  const reach = layout.halfW + 4;
  const scale = reach / stepLen;
  const dot = 2.4;
  ctx.fillStyle = RING;
  for (const neighbor of bond.neighbors) {
    const dq = neighbor.q;
    const dr = neighbor.r;
    const at = axial(dq, dr);
    ctx.beginPath();
    ctx.arc(cx + at.x * scale, cy + at.y * scale, dot, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function LandingGraphic() {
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

  return (
    <canvas
      ref={ref}
      className="block w-full bg-transparent"
      style={{ height: 280 }}
      aria-label="Pointy hexagon. Chain u −1, 0, 1. Step +1. Six plane neighbors."
    />
  );
}
