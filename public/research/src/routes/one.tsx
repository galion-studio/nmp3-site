import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import { oneHexagon } from "@/lib/onehex";

export const Route = createFileRoute("/one")({ component: OnePage });

function paint(canvas: HTMLCanvasElement, radius: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width < 2 || height < 2) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#1c1a16";
  ctx.fillRect(0, 0, width, height);

  const hex = oneHexagon(radius);
  const lift = hex.height;
  const bottom = hex.corners.map((c) => ({ x: c.x, y: -lift / 2, z: c.y }));
  const top = hex.corners.map((c) => ({ x: c.x, y: lift / 2, z: c.y }));
  const project = (p: { x: number; y: number; z: number }) => ({
    x: p.x * 0.9 + p.z * 0.45,
    y: -p.y * 0.9 + p.z * 0.55,
  });
  const pts = [...bottom, ...top].map(project);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const pad = 28;
  const scale = Math.min((width - pad * 2) / Math.max(0.001, maxX - minX), (height - pad * 2) / Math.max(0.001, maxY - minY));
  const ox = (width - (maxX - minX) * scale) / 2;
  const oy = (height - (maxY - minY) * scale) / 2;
  const at = (p: { x: number; y: number }) => ({ x: ox + (p.x - minX) * scale, y: oy + (p.y - minY) * scale });

  const wall = (i: number) => {
    const next = (i + 1) % 6;
    const face = [bottom[i]!, bottom[next]!, top[next]!, top[i]!];
    const depth = face.reduce((sum, p) => sum + p.x + p.z, 0);
    return { face, depth };
  };
  const walls = [0, 1, 2, 3, 4, 5].map(wall).sort((a, b) => a.depth - b.depth);

  const poly = (points: { x: number; y: number; z: number }[], fill: string) => {
    ctx.beginPath();
    points.forEach((p, i) => {
      const s = at(project(p));
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = "#d4a054";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  for (const item of walls) {
    if (item.depth >= 0) continue;
    poly(item.face, "#2a241c");
  }
  poly(top, "#3a2e20");
  for (const item of walls) {
    if (item.depth < 0) continue;
    poly(item.face, "#4a3b28");
  }
  ctx.strokeStyle = "#d4a054";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    const a = at(project(bottom[i]!));
    const b = at(project(top[i]!));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function OnePage() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [radius, setRadius] = useState(1);
  const hex = oneHexagon(radius);
  const holds =
    Math.abs(hex.side - hex.formulaSide) < 1e-9 &&
    Math.abs(hex.apothem - hex.formulaApothem) < 1e-9 &&
    Math.abs(hex.side - radius) < 1e-9;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => paint(canvas, radius);
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [radius]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="border-b border-line pb-4">
        <ViewSwitch />
        <p className="mt-4 font-mono text-xs tracking-widest text-brass">ONE HEXAGON</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">The hexagon</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          One polygon. Side equals radius. Apothem is R √3 / 2. The solid is this polygon lifted by its own radius. The
          4D figure uses this same corner angle in both planes. The Math tab checks the same identities.
        </p>
      </header>

      <label className="mt-4 flex min-h-11 max-w-md flex-col gap-1 text-sm">
        <span className="flex items-baseline justify-between">
          Radius <span className="font-mono text-brass">{radius.toFixed(2)}</span>
        </span>
        <input type="range" min={0.4} max={2} step={0.01} value={radius} onChange={(event) => setRadius(Number(event.target.value))} />
      </label>

      <canvas
        ref={ref}
        className="mt-3 aspect-square w-full max-w-lg rounded-card border border-line bg-surface"
        aria-label="One hexagonal prism built from the proven hexagon"
      />

      <p className={"mt-3 text-sm " + (holds ? "text-ok" : "text-fail")}>
        {holds ? "Holds." : "Fails."} Side {hex.side.toFixed(4)} equals radius {radius.toFixed(4)}. Apothem{" "}
        {hex.apothem.toFixed(4)}. The lift is {hex.vertices} vertices, {hex.edges} edges, {hex.faces} faces, Euler{" "}
        {hex.euler}.
      </p>
    </main>
  );
}
