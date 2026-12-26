import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import { hexAngle, sheetPitch } from "@/lib/geom";
import { HEX_RADIUS } from "@/lib/hex4";
import { loadRoof, localRoof, readRoof, type RoofCell, type RoofExports } from "@/lib/roof";
import { readTime, writeTime } from "@/lib/time";

export const Route = createFileRoute("/live")({ component: LivePage });

const PITCH = sheetPitch(HEX_RADIUS);
const MIN_K = 8;
const MAX_K = 720;

type Cam = { x: number; y: number; k: number };

function worldOf(cell: RoofCell): { x: number; y: number } {
  return { x: cell.x, y: cell.y + cell.u * PITCH };
}

function token(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function fitCam(width: number, height: number, cells: RoofCell[]): Cam {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const cell of cells) {
    const p = worldOf(cell);
    minX = Math.min(minX, p.x - 1);
    maxX = Math.max(maxX, p.x + 1);
    minY = Math.min(minY, p.y - 1);
    maxY = Math.max(maxY, p.y + 1);
  }
  const k = Math.min((width - 28) / (maxX - minX), (height - 28) / (maxY - minY));
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, k: Math.max(MIN_K, Math.min(MAX_K, k)) };
}

function LivePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const camRef = useRef<Cam>({ x: 0, y: 0, k: 40 });
  const fitRef = useRef(true);
  const speedRef = useRef(8);
  const pausedRef = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; k: number; x: number; y: number } | null>(null);
  const wasmRef = useRef<RoofExports | null>(null);
  const [speed, setSpeed] = useState(8);
  const [paused, setPaused] = useState(false);
  const [readout, setReadout] = useState("w —");
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let stop = false;
    loadRoof()
      .then((wasm) => {
        if (!stop) wasmRef.current = wasm;
      })
      .catch(() => {});
    let last = performance.now();
    let frames = 0;
    let acc = 0;
    let raf = 0;

    const screenOf = (wx: number, wy: number, cam: Cam, width: number, height: number) => ({
      x: (wx - cam.x) * cam.k + width / 2,
      y: (wy - cam.y) * cam.k + height / 2,
    });

    const zoomAt = (px: number, py: number, next: number, width: number, height: number) => {
      const cam = camRef.current;
      const k = Math.max(MIN_K, Math.min(MAX_K, next));
      const wx = (px - width / 2) / cam.k + cam.x;
      const wy = (py - height / 2) / cam.k + cam.y;
      camRef.current = { k, x: wx - (px - width / 2) / k, y: wy - (py - height / 2) / k };
      fitRef.current = false;
    };

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width < 2 || height < 2) {
        raf = requestAnimationFrame(draw);
        return;
      }
      if (!pausedRef.current && speedRef.current > 0) writeTime(readTime() + dt * speedRef.current * 0.05);
      const w = readTime();
      let cells: RoofCell[];
      let source = "local";
      try {
        if (wasmRef.current) {
          cells = readRoof(wasmRef.current, w).cells;
          source = "ROOF";
        } else {
          cells = localRoof(w).cells;
        }
      } catch {
        cells = localRoof(w).cells;
      }
      if (fitRef.current) camRef.current = fitCam(width, height, cells);
      const cam = camRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#1c1a16";
      ctx.fillRect(0, 0, width, height);
      const rad = cam.k;
      ctx.strokeStyle = "#3a342b";
      ctx.lineWidth = 1;
      for (const cell of cells) {
        const above = cells.find((other) => other.q === cell.q && other.r === cell.r && other.u === cell.u + 1);
        if (!above) continue;
        const a = screenOf(worldOf(cell).x, worldOf(cell).y, cam, width, height);
        const b = screenOf(worldOf(above).x, worldOf(above).y, cam, width, height);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      for (const cell of cells) {
          const at = worldOf(cell);
          const center = screenOf(at.x, at.y, cam, width, height);
          if (center.x < -rad || center.y < -rad || center.x > width + rad || center.y > height + rad) continue;
          const shade = Math.max(0, Math.min(1, cell.h));
          ctx.beginPath();
          for (let i = 0; i < 6; i += 1) {
            const theta = hexAngle(i);
            const x = center.x + Math.cos(theta) * rad;
            const y = center.y + Math.sin(theta) * rad;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fillStyle = `rgb(${26 + (212 - 26) * shade}, ${18 + (160 - 18) * shade}, ${8 + (84 - 8) * shade})`;
          ctx.fill();
          ctx.strokeStyle = "#d4a054";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          if (rad > 28) {
            ctx.fillStyle = "#f3eadc";
            ctx.font = "12px ui-monospace, monospace";
            ctx.fillText(`q ${cell.q} r ${cell.r}`, center.x - rad + 4, center.y - rad + 14);
            ctx.fillText(`u ${cell.u}  f ${cell.folded.toFixed(2)}`, center.x - rad + 4, center.y - rad + 28);
          }
        }

      const index = new Map(cells.map((cell) => [`${cell.q},${cell.r},${cell.u}`, cell]));
      const bonds: { dq: number; dr: number; color: string }[] = [
        { dq: 1, dr: 0, color: token("--color-brass", "#d4a054") },
        { dq: 1, dr: -1, color: token("--color-fg", "#f3eadc") },
        { dq: 0, dr: -1, color: token("--color-ok", "#8faf72") },
      ];
      ctx.lineWidth = 1.25;
      for (const bond of bonds) {
        ctx.strokeStyle = bond.color;
        for (const cell of cells) {
          if (cell.u !== 0) continue;
          const other = index.get(`${cell.q + bond.dq},${cell.r + bond.dr},0`);
          if (!other) continue;
          const a = screenOf(worldOf(cell).x, worldOf(cell).y, cam, width, height);
          const b = screenOf(worldOf(other).x, worldOf(other).y, cam, width, height);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      frames += 1;
      acc += dt;
      if (acc >= 0.25) {
        setReadout(`${source} · w ${w.toFixed(2)} · ${cells.length} hexes · zoom ${cam.k.toFixed(0)} · ${(frames / acc).toFixed(0)} fps`);
        setZoom(cam.k);
        frames = 0;
        acc = 0;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const cam = camRef.current;
      zoomAt(event.clientX - rect.left, event.clientY - rect.top, cam.k * Math.exp(-event.deltaY * 0.0012), rect.width, rect.height);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(raf);
      stop = true;
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  function localPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top, w: rect.width, h: rect.height };
  }

  function zoomButton(factor: number) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cam = camRef.current;
    const k = Math.max(MIN_K, Math.min(MAX_K, cam.k * factor));
    camRef.current = { ...cam, k };
    fitRef.current = false;
    setZoom(k);
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">LIVE · HEX DISK</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">2D map of the 4D field</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The live map is in the public archive on <a href="/open" className="font-semibold text-brass">Open</a>. The license is MIT.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          NMP3 is Noise, Map, Plane, three sheets. The honeycomb on this page is that sector.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          507 cells from the ROOF buffer. The same (q, r) is one column, and the line is the link between sheets. Play moves the same time as Field, Hex, and Space. If the wasm file is missing, the same disk is drawn locally.
        </p>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="flex min-h-11 flex-col gap-2 text-sm">
          <span className="flex items-baseline justify-between">
            Speed <span className="font-mono text-brass">{speed}</span>
          </span>
          <input
            type="range"
            min={0}
            max={30}
            step={1}
            value={speed}
            onChange={(event) => setSpeed(Number(event.target.value))}
          />
        </label>
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded-card border border-brass bg-brass px-4 text-sm font-semibold text-brass-ink"
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? "Play" : "Pause"}
        </button>
      </section>

      <p className="mt-4 font-mono text-sm text-brass">{readout}</p>
      <p className="mt-1 text-sm text-muted">Drag to move. Pinch or scroll to zoom. Rows are the sheets u = −1, 0, 1.</p>
      <p className="mt-1 text-sm text-muted">The three colors are the three bond directions, and a column is not one of them.</p>

      <div className="relative mt-3 h-[70svh] min-h-80 overflow-hidden rounded-card border border-line bg-surface">
        <canvas
          ref={canvasRef}
          className="h-full w-full touch-none"
          aria-label="Zoomable hex disk. Three sheets. Shared time."
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            const p = localPoint(event);
            pointers.current.set(event.pointerId, p);
            if (pointers.current.size === 2) {
              const [a, b] = [...pointers.current.values()];
              pinch.current = {
                dist: Math.hypot(a!.x - b!.x, a!.y - b!.y),
                k: camRef.current.k,
                x: (a!.x + b!.x) / 2,
                y: (a!.y + b!.y) / 2,
              };
            }
          }}
          onPointerMove={(event) => {
            if (!pointers.current.has(event.pointerId)) return;
            const prev = pointers.current.get(event.pointerId)!;
            const p = localPoint(event);
            pointers.current.set(event.pointerId, p);
            const cam = camRef.current;
            if (pointers.current.size >= 2 && pinch.current) {
              const [a, b] = [...pointers.current.values()];
              const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y) || 1;
              const midX = (a!.x + b!.x) / 2;
              const midY = (a!.y + b!.y) / 2;
              const k = Math.max(MIN_K, Math.min(MAX_K, pinch.current.k * (dist / pinch.current.dist)));
              const wx = (midX - p.w / 2) / cam.k + cam.x;
              const wy = (midY - p.h / 2) / cam.k + cam.y;
              camRef.current = { k, x: wx - (midX - p.w / 2) / k, y: wy - (midY - p.h / 2) / k };
              fitRef.current = false;
              return;
            }
            camRef.current = {
              ...cam,
              x: cam.x - (p.x - prev.x) / cam.k,
              y: cam.y - (p.y - prev.y) / cam.k,
            };
            fitRef.current = false;
          }}
          onPointerUp={(event) => {
            pointers.current.delete(event.pointerId);
            pinch.current = null;
          }}
          onPointerCancel={(event) => {
            pointers.current.delete(event.pointerId);
            pinch.current = null;
          }}
        />
        <div className="absolute bottom-3 right-3 flex gap-2">
          <button type="button" className="min-h-11 min-w-11 rounded-card border border-line bg-surface-2 font-semibold" onClick={() => zoomButton(1 / 1.4)} aria-label="Zoom out">
            −
          </button>
          <button type="button" className="min-h-11 min-w-11 rounded-card border border-line bg-surface-2 font-semibold" onClick={() => zoomButton(1.4)} aria-label="Zoom in">
            +
          </button>
          <button
            type="button"
            className="min-h-11 rounded-card border border-line bg-surface-2 px-3 font-semibold"
            onClick={() => {
              fitRef.current = true;
            }}
          >
            Fit
          </button>
        </div>
      </div>
      <p className="mt-2 font-mono text-xs text-muted">Scale {zoom.toFixed(0)} screen pixels per hexagon radius. The neighbor center is scale 2 and the shared wall is scale 1.</p>
    </main>
  );
}
