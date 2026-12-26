import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import { parseRoof, type Roof, type RoofExports } from "@/lib/roof";
import { useTime } from "@/lib/time";

export const Route = createFileRoute("/space")({ component: SpacePage });

type Frame = { width: number; height: number; panels: Uint8Array[] };

type RenderExports = {
  memory: WebAssembly.Memory;
  render_len: (w: number, yaw: number, phi: number) => number;
  render_ptr: () => number;
};

type RoofReadout = {
  magic: string;
  bytes: number;
  count: number;
  sliceLen: number;
  h: number;
  folded: number;
};

function decodeFrame(raw: Uint8Array): Frame {
  if (raw.length < 40 || String.fromCharCode(...raw.subarray(0, 4)) !== "SIM1") {
    throw new Error("The simulator did not return a frame");
  }
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const width = view.getUint32(4, true);
  const height = view.getUint32(8, true);
  const count = view.getUint32(12, true);
  const panel = width * height * 3;
  if (count !== 3 || raw.length < 40 + panel * 3) throw new Error("The frame is short");
  return {
    width,
    height,
    panels: [0, 1, 2].map((i) => raw.subarray(40 + i * panel, 40 + (i + 1) * panel)),
  };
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

function renderExports(instance: WebAssembly.Instance): RenderExports {
  const exports = instance.exports as Partial<RenderExports>;
  if (!exports.memory || typeof exports.render_len !== "function" || typeof exports.render_ptr !== "function") {
    throw new Error("The simulator did not return a frame");
  }
  return exports as RenderExports;
}

function roofExports(instance: WebAssembly.Instance): RoofExports {
  const exports = instance.exports as Partial<RoofExports>;
  if (typeof exports.roof_len !== "function" || typeof exports.roof_ptr !== "function" || !exports.memory) {
    throw new Error("space.wasm has no ROOF export");
  }
  return exports as RoofExports;
}

function readRoofBuffer(instance: WebAssembly.Instance, w: number): RoofReadout {
  const exports = roofExports(instance);
  const len = exports.roof_len(w);
  const ptr = exports.roof_ptr();
  const copy = new Uint8Array(len);
  copy.set(new Uint8Array(exports.memory.buffer, ptr, len));
  const magic = String.fromCharCode(copy[0] ?? 0, copy[1] ?? 0, copy[2] ?? 0, copy[3] ?? 0);
  const roof: Roof = parseRoof(copy);
  const center = roof.cells.find((cell) => cell.q === 0 && cell.r === 0 && cell.u === 0);
  if (!center) throw new Error("ROOF has no center cell");
  return {
    magic,
    bytes: copy.length,
    count: roof.count,
    sliceLen: roof.sliceLen,
    h: center.h,
    folded: center.folded,
  };
}

function draw(instance: WebAssembly.Instance, w: number, yaw: number, phi: number): Frame {
  const exports = renderExports(instance);
  const len = exports.render_len(w, yaw, phi);
  const ptr = exports.render_ptr();
  const raw = new Uint8Array(exports.memory.buffer, ptr, len).slice();
  return decodeFrame(raw);
}

function blit(canvas: HTMLCanvasElement, rgb: Uint8Array, width: number, height: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = width;
  canvas.height = height;
  const image = ctx.createImageData(width, height);
  for (let i = 0, p = 0; i < rgb.length; i += 3, p += 4) {
    image.data[p] = rgb[i] ?? 0;
    image.data[p + 1] = rgb[i + 1] ?? 0;
    image.data[p + 2] = rgb[i + 2] ?? 0;
    image.data[p + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

function message(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

function SpacePage() {
  const [w, setW] = useTime();
  const [yaw, setYaw] = useState(0.7);
  const [phi, setPhi] = useState(0.9);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [roof, setRoof] = useState<RoofReadout | null>(null);
  const [roofError, setRoofError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let stop = false;
    const timer = window.setTimeout(() => {
      setBusy(true);
      loadWasm()
        .then((instance) => {
          if (stop) return;
          try {
            const readout = readRoofBuffer(instance, w);
            if (stop) return;
            setRoof(readout);
            setRoofError(null);
          } catch (err: unknown) {
            if (stop) return;
            setRoof(null);
            setRoofError(message(err, "The ROOF buffer did not parse"));
          }
          try {
            const next = draw(instance, w, yaw, phi);
            if (stop) return;
            setFrame(next);
            setError(null);
          } catch (err: unknown) {
            if (stop) return;
            setError(message(err, "The simulator did not run"));
          }
        })
        .catch((err: unknown) => {
          if (stop) return;
          setError(message(err, "The simulator did not run"));
        })
        .finally(() => {
          if (!stop) setBusy(false);
        });
    }, 80);
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [w, yaw, phi]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">SPACE · RUST</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">2D, 3D, and 4D</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The same field in 2D, 3D, and 4D is in the public archive on{" "}
          <Link to="/open" className="font-semibold text-brass">
            Open
          </Link>
          . The license is MIT.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          2D is the hex plane. 3D lifts three sheets. 4D folds the value into the sheet axis. Time is the same value as
          Field and Hex. At time zero the sheet does not move. The panels take yaw and phi; the buffer's fold uses
          time. This host cannot start the x86 binary. The assembly in space.s is what the native tests call.
        </p>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <Slider label="Time" value={w} min={-2} max={2} onChange={setW} />
        <Slider label="Turn" value={yaw} min={-1.2} max={1.2} onChange={setYaw} />
        <Slider label="Fold value" value={phi} min={0} max={1.57} onChange={setPhi} />
      </section>
      {roof ? (
        <p className="mt-4 font-mono text-sm text-muted">
          <span className="text-brass">{roof.magic}</span>
          {` · ${roof.bytes} bytes · ${roof.count} cells · slice ${roof.sliceLen} · center h `}
          <span className="text-brass">{roof.h.toFixed(10)}</span>
          {" · folded "}
          <span className="text-brass">{roof.folded.toFixed(10)}</span>
        </p>
      ) : null}
      {roofError ? <p className="mt-4 text-sm text-fail">{roofError}</p> : null}
      {error ? <p className="mt-4 text-sm text-fail">{error}</p> : null}
      {busy && !error ? <p className="mt-4 text-sm text-muted">Running the simulator…</p> : null}

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="2D" note="The hex plane. The marks point downhill." frame={frame} index={0} />
        <Panel title="3D" note="Three sheets, lifted by the value, lit from one direction." frame={frame} index={1} />
        <Panel title="4D" note="The value is folded into the sheet axis." frame={frame} index={2} />
      </section>
    </main>
  );
}

function Panel({ title, note, frame, index }: { title: string; note: string; frame: Frame | null; index: number }) {
  return (
    <figure className="rounded-card border border-line bg-surface p-3">
      <figcaption>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{note}</p>
      </figcaption>
      <canvas
        className="mt-3 aspect-video w-full rounded-card border border-line bg-surface"
        aria-label={title}
        ref={(node) => {
          const rgb = frame?.panels[index];
          if (node && frame && rgb) blit(node, rgb, frame.width, frame.height);
        }}
      />
    </figure>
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
    <label className="flex min-h-11 flex-col gap-2 text-sm">
      <span className="flex items-baseline justify-between">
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