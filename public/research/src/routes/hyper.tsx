import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import {
  decodeScale,
  encodeScale,
  hexMeasures,
  markSpace,
  perspectiveMarks,
  type ScaleParams,
} from "@/lib/hyperhex";

export const Route = createFileRoute("/hyper")({ component: HyperPage });

type Frame = {
  viewW: number;
  viewH: number;
  wireW: number;
  wireH: number;
  perspective: Uint8Array;
  wires: Uint8Array[];
};

function decode(raw: Uint8Array): Frame {
  if (raw.length < 20 || String.fromCharCode(...raw.subarray(0, 4)) !== "HYP1") {
    throw new Error("The simulator did not return a frame");
  }
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const viewW = view.getUint32(4, true);
  const viewH = view.getUint32(8, true);
  const wireW = view.getUint32(12, true);
  const wireH = view.getUint32(16, true);
  const viewBytes = viewW * viewH * 3;
  const wireBytes = wireW * wireH * 3;
  if (raw.length < 20 + viewBytes + wireBytes * 3) throw new Error("The frame is short");
  let at = 20;
  const perspective = raw.subarray(at, at + viewBytes);
  at += viewBytes;
  const wires = [0, 1, 2].map(() => {
    const panel = raw.subarray(at, at + wireBytes);
    at += wireBytes;
    return panel;
  });
  return { viewW, viewH, wireW, wireH, perspective, wires };
}

let wasmReady: Promise<WebAssembly.Instance> | null = null;

function loadWasm(): Promise<WebAssembly.Instance> {
  if (!wasmReady) {
    wasmReady = fetch("/space.wasm")
      .then((res) => {
        if (!res.ok) throw new Error("The simulator file did not load");
        return res.arrayBuffer();
      })
      .then((bytes) => WebAssembly.instantiate(bytes))
      .then(({ instance }) => instance)
      .catch((err: unknown) => {
        wasmReady = null;
        throw err;
      });
  }
  return wasmReady;
}

function drawFrame(instance: WebAssembly.Instance, params: ScaleParams): Frame {
  const exports = instance.exports as {
    memory: WebAssembly.Memory;
    hyper_len: (ra: number, rb: number, alpha: number, beta: number, dist: number) => number;
    hyper_ptr: () => number;
  };
  const len = exports.hyper_len(params.radiusA, params.radiusB, params.alpha, params.beta, params.dist);
  const ptr = exports.hyper_ptr();
  return decode(new Uint8Array(exports.memory.buffer, ptr, len).slice());
}

function blit(canvas: HTMLCanvasElement, rgb: Uint8Array, sw: number, sh: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width < 2 || height < 2) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  const image = ctx.createImageData(sw, sh);
  for (let i = 0, p = 0; i < rgb.length; i += 3, p += 4) {
    image.data[p] = rgb[i] ?? 0;
    image.data[p + 1] = rgb[i + 1] ?? 0;
    image.data[p + 2] = rgb[i + 2] ?? 0;
    image.data[p + 3] = 255;
  }
  const off = document.createElement("canvas");
  off.width = sw;
  off.height = sh;
  off.getContext("2d")?.putImageData(image, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
}

const WIRES = [
  { title: "Drop ZW", note: "First hexagon." },
  { title: "Drop XY", note: "Second hexagon." },
  { title: "Drop YW", note: "One axis from each." },
];

function HyperPage() {
  const mainRef = useRef<HTMLCanvasElement>(null);
  const wireRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const [radiusA, setRadiusA] = useState(1);
  const [radiusB, setRadiusB] = useState(1);
  const [alpha, setAlpha] = useState(0.2);
  const [beta, setBeta] = useState(1);
  const [dist, setDist] = useState(5);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const params: ScaleParams = {
    radiusA,
    radiusB,
    alpha,
    beta,
    dist: Math.max(dist, Math.hypot(radiusA, radiusB) + 0.25),
  };
  const space = markSpace(perspectiveMarks(params));
  const scaleA = hexMeasures(radiusA);
  const scaleB = hexMeasures(radiusB);

  useEffect(() => {
    let stop = false;
    const timer = window.setTimeout(() => {
      loadWasm()
        .then((instance) => {
          if (stop) return;
          const frame = drawFrame(instance, params);
          const main = mainRef.current;
          if (main) blit(main, frame.perspective, frame.viewW, frame.viewH);
          frame.wires.forEach((panel, index) => {
            const canvas = wireRefs.current[index];
            if (canvas) blit(canvas, panel, frame.wireW, frame.wireH);
          });
          setError(null);
        })
        .catch((err: unknown) => {
          if (!stop) setError(err instanceof Error ? err.message : "The simulator did not run");
        });
    }, 30);
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [params.radiusA, params.radiusB, params.alpha, params.beta, params.dist]);

  useEffect(() => {
    const redraw = () => {
      loadWasm()
        .then((instance) => drawFrame(instance, params))
        .then((frame) => {
          const main = mainRef.current;
          if (main) blit(main, frame.perspective, frame.viewW, frame.viewH);
          frame.wires.forEach((panel, index) => {
            const canvas = wireRefs.current[index];
            if (canvas) blit(canvas, panel, frame.wireW, frame.wireH);
          });
        })
        .catch(() => {});
    };
    const observer = new ResizeObserver(redraw);
    if (mainRef.current) observer.observe(mainRef.current);
    for (const canvas of wireRefs.current) {
      if (canvas) observer.observe(canvas);
    }
    return () => observer.disconnect();
  }, [params.radiusA, params.radiusB, params.alpha, params.beta, params.dist]);

  function saveScale() {
    const bytes = encodeScale(params);
    const back = decodeScale(bytes);
    const same =
      back.radiusA === params.radiusA &&
      back.radiusB === params.radiusB &&
      back.alpha === params.alpha &&
      back.beta === params.beta &&
      back.dist === params.dist;
    setNote(same ? `Saved ${bytes.length} bytes. The five numbers read back the same.` : "The scale file did not read back.");
    const copy = bytes.slice();
    const url = URL.createObjectURL(new Blob([copy], { type: "application/octet-stream" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "hex-scale.bin";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function loadScale(file: File) {
    try {
      const next = decodeScale(new Uint8Array(await file.arrayBuffer()));
      setRadiusA(next.radiusA);
      setRadiusB(next.radiusB);
      setAlpha(next.alpha);
      setBeta(next.beta);
      setDist(next.dist);
      setNote(`Loaded ${file.name}. ${file.size} bytes.`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Could not read that scale file");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="border-b border-line pb-4">
        <ViewSwitch />
        <p className="mt-4 font-mono text-xs tracking-widest text-brass">6–6 DUOPRISM · RUST</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">2D perspective</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          36 vertices, 72 edges, each of degree 4. The two edge directions at a vertex are orthogonal. Each drawn mark
          is a hexagon: the four corners of its bounding square are empty. Each cell is a hexagon, the six neighbor
          distances are equal, and a square grid's diagonal is √2. Brass marks are points. Light marks are
          walls. On the native build the turn and the divide are assembly. This browser runs the same formulas. A
          turn of 60° permutes the three flats of a hexagon, so the scale is unchanged and the six vertices match.
        </p>
      </header>

      <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Slider label="Radius A" value={radiusA} min={0.4} max={2} onChange={setRadiusA} />
        <Slider label="Radius B" value={radiusB} min={0.4} max={2} onChange={setRadiusB} />
        <Slider label="XZ turn" value={alpha} min={-3.14} max={3.14} onChange={setAlpha} />
        <Slider label="YW turn" value={beta} min={-3.14} max={3.14} onChange={setBeta} />
        <Slider label="Distance" value={params.dist} min={1.5} max={8} onChange={setDist} />
      </section>

      {error ? <p className="mt-3 text-sm text-fail">{error}</p> : null}
      <p className="mt-3 text-sm text-ok">
        {space.points} points. {space.walls} walls. Overlaps {space.overlaps}. Side A {scaleA.side.toFixed(2)}, apothem{" "}
        {scaleA.apothem.toFixed(2)}. Side B {scaleB.side.toFixed(2)}, apothem {scaleB.apothem.toFixed(2)}.
      </p>

      <canvas
        ref={mainRef}
        className="mx-auto mt-3 aspect-square w-full max-w-lg rounded-card border border-line bg-surface"
        aria-label="Fitted 2D perspective of the hyperhexagon"
      />

      <section className="mt-3 grid gap-3 sm:grid-cols-3">
        {WIRES.map((item, index) => (
          <figure key={item.title} className="rounded-card border border-line bg-surface p-3">
            <figcaption>
              <h2 className="text-base font-semibold">{item.title}</h2>
              <p className="text-sm text-muted">{item.note}</p>
            </figcaption>
            <canvas
              ref={(node) => {
                wireRefs.current[index] = node;
              }}
              className="mt-2 aspect-[10/7] w-full rounded-card border border-line bg-surface"
              aria-label={item.title}
            />
          </figure>
        ))}
      </section>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={saveScale} className="min-h-11 rounded-card bg-brass px-4 font-semibold text-brass-ink">
          Save the scale
        </button>
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-card border border-line bg-surface-2 px-4 font-semibold">
          Load a scale
          <input
            type="file"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void loadScale(file);
            }}
          />
        </label>
      </div>
      {note ? <p className="mt-3 break-all text-sm">{note}</p> : null}
    </main>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex min-h-11 flex-col gap-1 text-sm">
      <span className="flex items-baseline justify-between gap-2">
        {label} <span className="font-mono text-brass">{value.toFixed(2)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
