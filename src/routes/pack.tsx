import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import {
  ADDRESS_LIMIT_BYTES,
  FREQUENCY,
  HOST,
  NEXT_BYTES,
  NEXT_SIDE,
  OCTAVES,
  PACK_BYTES,
  SEED,
  SIDE,
  getPack,
  getPackServer,
  packBytes,
  planeReady,
  startPack,
  subscribePack,
} from "@/lib/pack4";

export const Route = createFileRoute("/pack")({ component: PackPage });

const INK = [26, 18, 8];
const BRASS = [212, 160, 84];

function paint(canvas: HTMLCanvasElement, samples: Uint8Array, width: number, height: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = width;
  canvas.height = height;
  const image = ctx.createImageData(width, height);
  for (let i = 0, p = 0; i < samples.length; i += 1, p += 4) {
    const u = (samples[i] ?? 0) / 255;
    image.data[p] = INK[0] + (BRASS[0] - INK[0]) * u;
    image.data[p + 1] = INK[1] + (BRASS[1] - INK[1]) * u;
    image.data[p + 2] = INK[2] + (BRASS[2] - INK[2]) * u;
    image.data[p + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

function PackPage() {
  const pack = useSyncExternalStore(subscribePack, getPack, getPackServer);
  const [z, setZ] = useState(51);
  const [w, setW] = useState(0);
  const [y, setY] = useState(51);

  useEffect(() => {
    startPack();
  }, []);

  const done = pack.planes >= SIDE * SIDE;
  const xyReady = pack.buffer !== null && planeReady(pack.planes, z, w);
  const xwReady = pack.buffer !== null && planeReady(pack.planes, z, 0);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">L3 · 102⁴ UINT8</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">4D pack</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The package holds 32 chunks of 65,536 bytes. The header is 84 bytes. A package of 2,097,152 bytes takes 6 witness transactions. PAR1 rebuilds one missing chunk. PAR1 and PAR2 rebuild two missing chunks.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          A package of 2,097,152 bytes splits into 5 payloads of 397,333 bytes and a last payload of 110,487 bytes.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          This is a square uint8 cube, side {SIDE}, {PACK_BYTES.toLocaleString()} bytes. It is not the hex disk. Side{" "}
          {NEXT_SIDE} is {NEXT_BYTES.toLocaleString()} bytes and does not fit in the {HOST.l3.toLocaleString()} byte L3.
          The W slider here is a cube index, not the time shared by Field, Hex, and Space.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The pack writer is in the public archive on <a href="/open" className="font-semibold text-brass">Open</a>. A file is stored only when the gzip fits. The license is MIT.
        </p>
      </header>

      <p className="mt-4 max-w-2xl text-sm text-muted">
        The square cube on this page is not the hex lattice. Hex storage is 3 sectors of 169 cells. Chunks are 64 KB of the gzip. The NMPK package is at most 2 MB and holds the compressed file only when that gzip fits. It does not hold a larger file.
      </p>

      <section className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Processor limits used for the pack</caption>
          <tbody>
            <Row label="Processor" value={`${HOST.model}, ${HOST.cores} cores`} />
            <Row label="L1 data" value={`${HOST.l1d.toLocaleString()} bytes`} />
            <Row label="L2" value={`${HOST.l2.toLocaleString()} bytes`} />
            <Row label="L3" value={`${HOST.l3.toLocaleString()} bytes`} />
            <Row label="RAM" value={`${HOST.ram.toLocaleString()} bytes`} />
            <Row label="Widest register" value={`${HOST.avx512} bytes. A row is ${SIDE}, so one vector and a ${SIDE - HOST.avx512} byte tail.`} />
            <Row label="uint8 address limit" value={`${ADDRESS_LIMIT_BYTES.toLocaleString()} bytes. Larger than this RAM.`} />
            <Row label="Stored" value={pack.error ?? `${packBytes(pack.planes).toLocaleString()} / ${PACK_BYTES.toLocaleString()} bytes`} />
          </tbody>
        </table>
      </section>

      {pack.error ? <p className="mt-4 text-sm text-fail">{pack.error}</p> : null}
      {!done && !pack.error ? (
        <p className="mt-4 text-sm text-muted">Packing. The page stays usable. Slices appear as their plane is written.</p>
      ) : null}

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <Slider label="Y" value={y} onChange={setY} />
        <Slider label="Z" value={z} onChange={setZ} />
        <Slider label="W" value={w} onChange={setW} />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        <Slice
          title="XY"
          note={`Fixed z ${z}, w ${w}. ${OCTAVES} octave.`}
          ready={xyReady}
          draw={(canvas) => {
            if (!pack.buffer) return;
            const samples = pack.buffer.subarray(planeIndexBytes(z, w), planeIndexBytes(z, w) + SIDE * SIDE);
            paint(canvas, samples, SIDE, SIDE);
          }}
        />
        <Slice
          title="XW"
          note={`Fixed y ${y}, z ${z}. W runs downward.`}
          ready={xwReady}
          draw={(canvas) => {
            if (!pack.buffer) return;
            const samples = new Uint8Array(SIDE * SIDE);
            for (let ww = 0; ww < SIDE; ww += 1) {
              if (!planeReady(pack.planes, z, ww)) break;
              const row = planeIndexBytes(z, ww) + y * SIDE;
              samples.set(pack.buffer.subarray(row, row + SIDE), ww * SIDE);
            }
            paint(canvas, samples, SIDE, SIDE);
          }}
        />
      </section>
    </main>
  );
}

function planeIndexBytes(z: number, w: number): number {
  return (w * SIDE + z) * SIDE * SIDE;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <tr className="border-b border-line last:border-b-0">
      <th scope="row" className="block px-4 pt-3 text-left font-normal text-muted sm:table-cell sm:w-2/5 sm:py-3">
        {label}
      </th>
      <td className="block px-4 pb-3 font-mono break-all sm:table-cell sm:py-3">{value}</td>
    </tr>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="flex min-h-11 flex-col gap-2 text-sm">
      <span className="flex items-baseline justify-between">
        {label} <span className="font-mono text-brass">{value}</span>
      </span>
      <input type="range" min={0} max={SIDE - 1} step={1} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function Slice({
  title,
  note,
  ready,
  draw,
}: {
  title: string;
  note: string;
  ready: boolean;
  draw: (canvas: HTMLCanvasElement) => void;
}) {
  return (
    <figure className="rounded-card border border-line bg-surface p-3">
      <figcaption>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{ready ? note : "This plane is not written yet."}</p>
      </figcaption>
      <canvas
        className="mt-3 aspect-square w-full rounded-card border border-line bg-surface [image-rendering:pixelated]"
        aria-label={title}
        ref={(node) => {
          if (node && ready) draw(node);
        }}
      />
    </figure>
  );
}
