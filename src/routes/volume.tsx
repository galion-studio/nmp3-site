import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import { SparsePlot } from "@/components/SparsePlot";
import {
  boxSize,
  decodeJson,
  decodeSvox,
  denseBytes,
  encodeJson,
  encodeSvox,
  exceedsU32,
  formatBytes,
  keyOf,
  linearOffset,
  originBox,
  quantizeUnit,
  sparseFileBytes,
  type Voxel,
} from "@/lib/sparse";

export const Route = createFileRoute("/volume")({ component: VolumePage });

const EXAMPLE: Voxel = { x: 5900, y: 88, z: 1200, v: 0.5467 };

function VolumePage() {
  const [voxels, setVoxels] = useState<Voxel[]>([EXAMPLE]);
  const [x, setX] = useState(String(EXAMPLE.x));
  const [y, setY] = useState(String(EXAMPLE.y));
  const [z, setZ] = useState(String(EXAMPLE.z));
  const [value, setValue] = useState(String(EXAMPLE.v));
  const [read, setRead] = useState<string>("0.5467");
  const [error, setError] = useState<string | null>(null);

  const tight = useMemo(() => boxSize(voxels), [voxels]);
  const fromZero = useMemo(() => originBox(voxels), [voxels]);
  const fileBytes = sparseFileBytes(voxels.length);
  const q = quantizeUnit(EXAMPLE.v);

  function parseCell(): Voxel {
    const cell = {
      x: Number(x),
      y: Number(y),
      z: Number(z),
      v: Number(value),
    };
    if (!Number.isInteger(cell.x) || !Number.isInteger(cell.y) || !Number.isInteger(cell.z)) {
      throw new Error("Coordinates have to be integers");
    }
    if (!Number.isFinite(cell.v)) throw new Error("Value has to be a finite number");
    if (cell.x > 2147483647 || cell.y > 2147483647 || cell.z > 2147483647 || cell.x < -2147483648 || cell.y < -2147483648 || cell.z < -2147483648) {
      throw new Error("Coordinates have to fit in a signed 32-bit integer");
    }
    return cell;
  }

  function write() {
    try {
      const cell = parseCell();
      setError(null);
      setVoxels((prev) => {
        const next = prev.filter((p) => keyOf(p.x, p.y, p.z) !== keyOf(cell.x, cell.y, cell.z));
        next.push(cell);
        return next;
      });
      setRead(String(Math.fround(cell.v)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Write failed");
    }
  }

  function lookup() {
    try {
      const cell = parseCell();
      setError(null);
      const found = voxels.find((p) => p.x === cell.x && p.y === cell.y && p.z === cell.z);
      setRead(found ? String(found.v) : "empty");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Read failed");
    }
  }

  function remove() {
    try {
      const cell = parseCell();
      setError(null);
      setVoxels((prev) => prev.filter((p) => keyOf(p.x, p.y, p.z) !== keyOf(cell.x, cell.y, cell.z)));
      setRead("empty");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  function download(bytes: Uint8Array, name: string, type: string) {
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([ab], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onFile(file: File) {
    setError(null);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const next = file.name.endsWith(".json") ? decodeJson(new TextDecoder().decode(buf)) : decodeSvox(buf);
      setVoxels(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that file");
    }
  }

  const originDense = fromZero ? denseBytes(fromZero.nx, fromZero.ny, fromZero.nz, 4) : null;
  const tightDense = tight ? denseBytes(tight.nx, tight.ny, tight.nz, 4) : null;
  const offset =
    fromZero == null ? null : linearOffset(EXAMPLE.x, EXAMPLE.y, EXAMPLE.z, fromZero.nx, fromZero.ny);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">SPARSE · SVOX</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Read and write a cell</h1>
        <p className="mt-2 max-w-2xl text-muted">
          This page is in the public archive on <a href="/open" className="font-semibold text-brass">Open</a>. The license is MIT.
        </p>
        <p className="mt-2 max-w-2xl text-muted">
          Only cells you write are stored. One cell at (5900, 88, 1200) does not allocate the dense box out to that
          corner. The file is 12 bytes, then 16 bytes per cell. This is not the hex disk, and it is not the square pack
          cube.
        </p>
      </header>

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Cells written" value={String(voxels.length)} />
        <Stat label="File size" value={formatBytes(BigInt(fileBytes))} />
        <Stat label="Read at the form" value={read} />
      </section>

      <section className="mt-4 rounded-card border border-line bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="X" value={x} onChange={setX} />
          <Field label="Y" value={y} onChange={setY} />
          <Field label="Z" value={z} onChange={setZ} />
          <Field label="Value" value={value} onChange={setValue} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={write} className="min-h-11 rounded-card bg-brass px-4 font-semibold text-brass-ink">
            Write
          </button>
          <button type="button" onClick={lookup} className="min-h-11 rounded-card border border-line bg-surface-2 px-4 font-semibold">
            Read
          </button>
          <button type="button" onClick={remove} className="min-h-11 rounded-card border border-line bg-surface-2 px-4 font-semibold">
            Delete
          </button>
          <button
            type="button"
            onClick={() => download(encodeSvox(voxels), "volume.svox", "application/octet-stream")}
            className="min-h-11 rounded-card border border-line bg-surface-2 px-4 font-semibold"
          >
            Download .svox
          </button>
          <button
            type="button"
            onClick={() =>
              download(new TextEncoder().encode(encodeJson(voxels)), "volume.json", "application/json")
            }
            className="min-h-11 rounded-card border border-line bg-surface-2 px-4 font-semibold"
          >
            Download .json
          </button>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-card border border-line bg-surface-2 px-4 font-semibold">
            Open file
            <input
              type="file"
              accept=".svox,.json,application/json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onFile(file);
              }}
            />
          </label>
        </div>
        {error ? <p className="mt-3 text-sm text-fail">{error}</p> : null}
      </section>

      <SparsePlot voxels={voxels} />

      <section className="mt-4 overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Stored cells</caption>
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="px-4 py-3 font-medium">X</th>
              <th className="px-4 py-3 font-medium">Y</th>
              <th className="px-4 py-3 font-medium">Z</th>
              <th className="px-4 py-3 font-medium">Value</th>
            </tr>
          </thead>
          <tbody>
            {voxels.map((p) => (
              <tr key={keyOf(p.x, p.y, p.z)} className="border-b border-line last:border-b-0">
                <td className="px-4 py-3 font-mono">{p.x}</td>
                <td className="px-4 py-3 font-mono">{p.y}</td>
                <td className="px-4 py-3 font-mono">{p.z}</td>
                <td className="px-4 py-3 font-mono">{p.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-4 rounded-card border border-line bg-surface p-4 text-sm">
        <h2 className="font-semibold">What a dense grid would cost</h2>
        <p className="mt-2 text-muted">
          Counts are computed here from the cells on this page. A cube of side 256 stored as one byte per cell is{" "}
          {formatBytes(denseBytes(256, 256, 256, 1))}. That part of the note you pasted is right.
        </p>
        {fromZero && originDense !== null ? (
          <p className="mt-2">
            From the origin through the highest stored cell, a dense float grid is {fromZero.nx} × {fromZero.ny} ×{" "}
            {fromZero.nz} × 4 bytes = {formatBytes(originDense)}.
          </p>
        ) : (
          <p className="mt-2">A from-zero dense grid is not shown, because a stored coordinate is negative.</p>
        )}
        {tight && tightDense !== null ? (
          <p className="mt-2">
            The tight box around only the stored cells is {tight.nx} × {tight.ny} × {tight.nz} × 4 ={" "}
            {formatBytes(tightDense)}. One cell is 4 bytes. The file is {fileBytes} bytes because of the header.
          </p>
        ) : null}
        {q ? (
          <p className="mt-2 text-muted">
            0.5467 quantized into a byte on the range 0 to 1 is {q.byte}, which reads back as {q.back.toFixed(6)}. The
            file keeps the float.
          </p>
        ) : null}
        {offset !== null && fromZero && voxels.some((p) => p.x === EXAMPLE.x && p.y === EXAMPLE.y && p.z === EXAMPLE.z) ? (
          <CubeIndex fromZero={fromZero} boxOffset={offset} />
        ) : null}
      </section>
    </main>
  );
}

function CubeIndex({
  fromZero,
  boxOffset,
}: {
  fromZero: { nx: number; ny: number; nz: number };
  boxOffset: bigint;
}) {
  const side = Math.max(fromZero.nx, fromZero.ny, fromZero.nz);
  const cube = linearOffset(EXAMPLE.x, EXAMPLE.y, EXAMPLE.z, side, side);
  return (
    <p className="mt-2 text-muted">
      In that {fromZero.nx} × {fromZero.ny} × {fromZero.nz} box, the linear index of (5900, 88, 1200) is{" "}
      {boxOffset.toLocaleString("en-US")}
      {exceedsU32(boxOffset) ? ", which does not fit in a 32-bit unsigned integer" : ""}. As a cube of side {side}, the
      same cell’s index is {cube.toLocaleString("en-US")}
      {exceedsU32(cube) ? ", which does not" : ""}.
    </p>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-line bg-surface px-4 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 break-all font-mono text-sm text-brass">{value}</div>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode="decimal"
        className="mt-1 min-h-11 w-full rounded-card border border-line bg-surface-2 px-3 font-mono"
      />
    </label>
  );
}
