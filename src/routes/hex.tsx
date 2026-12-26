import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import { hexAngle, sheetPitch } from "@/lib/geom";
import { CHUNK, SECTORS } from "@/lib/catalog";
import { HEX_RADIUS, codeCells, encodeHexNoiseMap, hexProof, radiusForBytes, readCellCode, writeCellCode } from "@/lib/hex4";
import { diskCensus } from "@/lib/mathproof";
import { loadRoof, localRoof, readRoof, type Roof, type RoofCell } from "@/lib/roof";
import { useTime } from "@/lib/time";

export const Route = createFileRoute("/hex")({ component: HexPage });

function byteOf(h: number): number {
  const t = h <= 0 ? 0 : h >= 1 ? 1 : h;
  return Math.round(t * 255);
}

function hexScale(x: number, y: number): number {
  const flat = Math.sqrt(3) / 2;
  return Math.max(Math.abs(x), Math.abs(x / 2 - flat * y), Math.abs(x / 2 + flat * y)) / flat;
}

function token(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function parseHex(color: string): [number, number, number] {
  const hex = color.replace("#", "");
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

function mix(a: [number, number, number], b: [number, number, number], t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const c = a.map((channel, i) => Math.round(channel + ((b[i] ?? channel) - channel) * u));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function paint(canvas: HTMLCanvasElement, cells: RoofCell[], sheet: "plane" | "stack" | "disk", view: { x: number; y: number; k: number } | null) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width < 2 || height < 2) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = token("--color-surface", "#1c1a16");
  const line = token("--color-line", "#3a342b");
  const brass = parseHex(token("--color-brass", "#d4a054"));
  const ink = parseHex(token("--color-brass-ink", "#1a1208"));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const shown = sheet === "plane" ? cells.filter((cell) => cell.u === 0) : cells;
  if (shown.length === 0) return;
  const pitch = sheetPitch(HEX_RADIUS);
  const placed = shown.map((cell) => ({
    x: cell.x,
    y: cell.y + (sheet === "stack" ? cell.u * pitch : 0),
    cell,
  }));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of placed) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const pad = 28;
  const spanX = Math.max(shown.length === 1 ? 2.2 : 0.001, maxX - minX);
  const spanY = Math.max(shown.length === 1 ? 2.2 : 0.001, maxY - minY);
  const fitted = {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
    k: Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY),
  };
  const cam = sheet === "plane" && view ? view : fitted;
  const project = (x: number, y: number) => ({
    x: width / 2 + (x - cam.x) * cam.k,
    y: height / 2 + (y - cam.y) * cam.k,
  });

  if (sheet === "stack") {
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    for (const point of placed) {
      const above = placed.find((other) => other.cell.q === point.cell.q && other.cell.r === point.cell.r && other.cell.u === point.cell.u + 1);
      if (!above) continue;
      const a = project(point.x, point.y);
      const b = project(above.x, above.y);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  for (const point of placed) {
    const at = project(point.x, point.y);
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const theta = hexAngle(i);
      const px = at.x + Math.cos(theta) * cam.k;
      const py = at.y + Math.sin(theta) * cam.k;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = mix(ink, brass, point.cell.h);
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
  }
}

function HexPage() {
  const cellRef = useRef<HTMLCanvasElement>(null);
  const planeRef = useRef<HTMLCanvasElement>(null);
  const stackRef = useRef<HTMLCanvasElement>(null);
  const sectorRef0 = useRef<HTMLCanvasElement>(null);
  const sectorRef1 = useRef<HTMLCanvasElement>(null);
  const sectorRef2 = useRef<HTMLCanvasElement>(null);
  const [roof, setRoof] = useState<Roof>(() => localRoof(0));
  const [source, setSource] = useState("local");
  const [view, setView] = useState<{ x: number; y: number; k: number } | null>(null);
  const [w, setW] = useTime();
  const [sliceNote, setSliceNote] = useState("No file yet.");
  const proof = hexProof(w);
  const bytes = roof.cells.map((cell) => byteOf(cell.h));
  const mid = roof.cells.filter((cell) => cell.u === 0).map((cell) => byteOf(cell.h));
  const min = Math.min(...bytes);
  const max = Math.max(...bytes);
  const mean = bytes.reduce((sum, byte) => sum + byte, 0) / bytes.length;
  const centerCell = roof.cells.find((cell) => cell.q === 0 && cell.r === 0 && cell.u === 0);
  const center = centerCell ? byteOf(centerCell.h) : 0;
  const hexagon = proof.planeDegree === 6 && proof.edgeMax - proof.edgeMin < 1e-9 && proof.mismatches === 0;
  const census = diskCensus(HEX_RADIUS);
  const neighborScale = hexScale(Math.sqrt(3), 0);
  const wallScale = hexScale(Math.sqrt(3) / 2, 0);

  useEffect(() => {
    const plane = planeRef.current;
    const stack = stackRef.current;
    const cell = cellRef.current;
    const sectors = [sectorRef0.current, sectorRef1.current, sectorRef2.current];
    if (!plane || !stack || !cell || sectors.some((canvas) => !canvas)) return;
    const draw = () => {
      const center = roof.cells.find((item) => item.q === 0 && item.r === 0 && item.u === 0);
      paint(cell, center ? [center] : [], "disk", null);
      paint(plane, roof.cells, "plane", view);
      paint(stack, roof.cells, "stack", null);
      [0, -1, 1].forEach((u, index) => {
        const canvas = sectors[index];
        if (canvas) paint(canvas, roof.cells.filter((item) => item.u === u), "disk", null);
      });
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(plane);
    observer.observe(stack);
    observer.observe(cell);
    for (const canvas of sectors) if (canvas) observer.observe(canvas);
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = plane.getBoundingClientRect();
      const px = event.clientX - rect.left - rect.width / 2;
      const py = event.clientY - rect.top - rect.height / 2;
      setView((current) => {
        const base = current ?? { x: 0, y: 0, k: 28 };
        const k = Math.max(8, Math.min(240, base.k * Math.exp(-event.deltaY * 0.001)));
        return { k, x: base.x + px / base.k - px / k, y: base.y + py / base.k - py / k };
      });
    };
    plane.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      plane.removeEventListener("wheel", onWheel);
    };
  }, [roof, view]);

  useEffect(() => {
    let stop = false;
    loadRoof()
      .then((wasm) => {
        if (stop) return;
        setRoof(readRoof(wasm, w));
        setSource("ROOF");
      })
      .catch(() => {
        if (stop) return;
        setRoof(localRoof(w));
        setSource("local");
      });
    return () => {
      stop = true;
    };
  }, [w]);

  function saveMap() {
    const bytes = encodeHexNoiseMap(w);
    const copy = bytes.slice();
    const url = URL.createObjectURL(new Blob([copy], { type: "application/octet-stream" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "hex-noise-map.bin";
    a.click();
    URL.revokeObjectURL(url);
  }

  function download(bytes: Uint8Array, name: string) {
    const copy = bytes.slice();
    const url = URL.createObjectURL(new Blob([copy], { type: "application/octet-stream" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onWrite(file: File) {
    const raw = new Uint8Array(await file.arrayBuffer());
    const written = writeCellCode(raw);
    const back = readCellCode(written);
    let match = back.length === raw.length;
    for (let i = 0; match && i < raw.length; i += 1) match = back[i] === raw[i];
    const radius = radiusForBytes(raw.length);
    setSliceNote(
      `${file.name}: ${raw.length.toLocaleString("en-US")} bytes, one per cell, radius ${radius}, ${codeCells(radius).toLocaleString("en-US")} cells, code ${written.length.toLocaleString("en-US")} bytes. Read back ${match ? "matches" : "does not match"}.`,
    );
    if (match) download(written, `${file.name}.hx3c`);
  }

  async function onRead(file: File) {
    try {
      const packed = new Uint8Array(await file.arrayBuffer());
      const back = readCellCode(packed);
      const name = file.name.replace(/\.hx3c$/i, "") || "restored.bin";
      setSliceNote(`Read ${file.name}: ${back.length.toLocaleString("en-US")} bytes restored from the cells.`);
      download(back, name);
    } catch (error) {
      setSliceNote(error instanceof Error ? error.message : "Read failed");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">HEX MAP</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Hex, and its 2D slice</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The package header is 84 bytes and begins with NMPK.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The field frame is 16 bytes plus 32 bytes a cell. It is computed. It is not a stored file.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The drawn disk stays radius {HEX_RADIUS}, {codeCells(HEX_RADIUS).toLocaleString("en-US")} cells. The code is the same disk grown until one byte per cell holds the file. A 2,953-byte QR is passed at radius {radiusForBytes(2954)}, {codeCells(radiusForBytes(2954)).toLocaleString("en-US")} cells.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The package ends with PAR1 and PAR2. One or two missing chunks can be rebuilt from them. A third missing chunk cannot.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The 2D slice is the middle sheet. Beside it is the sheet with all three layers. Below that, each sector is one of those layers, and a chunk is 64 KB of gzip mixed with one sector.
        </p>
      </header>

      <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.15fr)_minmax(0,1.15fr)]">
        <figure className="rounded-card border border-line bg-surface p-3">
          <figcaption>
            <h2 className="text-lg font-semibold">Cell</h2>
            <p className="mt-1 text-sm text-muted">One hex. q 0, r 0, u 0. Byte {center}.</p>
          </figcaption>
          <canvas ref={cellRef} className="mt-3 aspect-square w-full rounded-card border border-line bg-surface" aria-label="One hex cell" />
        </figure>
        <figure className="rounded-card border border-line bg-surface p-3">
          <figcaption>
            <h2 className="text-lg font-semibold">2D slice</h2>
            <p className="mt-1 text-sm text-muted">Middle sheet only. One flat layer. Color is the cell value.</p>
          </figcaption>
          <canvas
            ref={planeRef}
            className="mt-3 aspect-square w-full touch-none rounded-card border border-line bg-surface"
            aria-label="2D hexagonal slice of the 4D field"
          />
          <div className="mt-2 flex gap-2">
            <button type="button" className="min-h-11 min-w-11 rounded-card border border-line bg-surface-2 font-semibold" onClick={() => setView((current) => ({ x: current?.x ?? 0, y: current?.y ?? 0, k: Math.min(240, (current?.k ?? 28) * 1.4) }))} aria-label="Zoom in">+</button>
            <button type="button" className="min-h-11 min-w-11 rounded-card border border-line bg-surface-2 font-semibold" onClick={() => setView((current) => ({ x: current?.x ?? 0, y: current?.y ?? 0, k: Math.max(8, (current?.k ?? 28) / 1.4) }))} aria-label="Zoom out">−</button>
            <button type="button" className="min-h-11 rounded-card border border-line bg-surface-2 px-3 font-semibold" onClick={() => setView(null)}>Fit</button>
          </div>
        </figure>
        <figure className="rounded-card border border-line bg-surface p-3">
          <figcaption>
            <h2 className="text-lg font-semibold">Sheet, all layers</h2>
            <p className="mt-1 text-sm text-muted">
              {roof.count} cells. The same (q, r) is one column. The line is the only link between layers.
            </p>
          </figcaption>
          <canvas
            ref={stackRef}
            className="mt-3 aspect-square w-full rounded-card border border-line bg-surface"
            aria-label="Three hexagonal sheets of the noise map"
          />
        </figure>
      </section>

      <section className="mt-4 rounded-card border border-line bg-surface p-4">
        <h2 className="text-lg font-semibold">Sector</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          {SECTORS} sectors, {mid.length} cells each. Sector 0 is the middle sheet. Sector 1 is the sheet below. Sector 2 is the sheet above.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {(["Sector 0 · u 0", "Sector 1 · u −1", "Sector 2 · u 1"] as const).map((label, index) => (
            <figure key={label}>
              <figcaption className="text-sm text-muted">{label}</figcaption>
              <canvas
                ref={index === 0 ? sectorRef0 : index === 1 ? sectorRef1 : sectorRef2}
                className="mt-2 aspect-square w-full rounded-card border border-line bg-surface"
                aria-label={label}
              />
            </figure>
          ))}
        </div>
      </section>

      <section className="mt-4 rounded-card border border-line bg-surface p-4">
        <h2 className="text-lg font-semibold">Chunk</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          One chunk is {CHUNK.toLocaleString("en-US")} bytes of the gzip body. Chunk n is mixed with sector n mod {SECTORS}. The six tiles are the assignment, not a stored file.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <p key={index} className="rounded-card border border-line bg-surface-2 px-3 py-3 font-mono text-sm">
              chunk {index}
              <span className="mt-1 block text-muted">sector {index % SECTORS} · {CHUNK.toLocaleString("en-US")} B</span>
            </p>
          ))}
        </div>
      </section>

      <label className="mt-4 flex min-h-11 flex-col gap-2 text-sm">
        <span className="flex items-baseline justify-between">
          Fourth axis <span className="font-mono text-brass">{w.toFixed(2)}</span>
        </span>
        <input
          type="range"
          min={-2}
          max={2}
          step={0.01}
          value={w}
          onChange={(event) => setW(Number(event.target.value))}
        />
      </label>

      <section className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Hex proof</caption>
          <tbody>
            {(
              [
                ["Source", `${source} · ${roof.count} cells · slice ${roof.sliceLen}`],
                ["Lattice", hexagon ? "hex" : "failed the hex check"],
                ["Cells in the 2D sheet", `${proof.sheetCells} = 3×${HEX_RADIUS}×${HEX_RADIUS + 1}+1`],
                ["Cells saved", String(proof.nodes)],
                ["Neighbors of the center", String(proof.planeDegree)],
                ["Edge lengths", `${proof.edgeMin.toFixed(6)} … ${proof.edgeMax.toFixed(6)}`],
                ["Plane bonds", `${census.edges} × 3 = ${census.edges * 3}`],
                ["Columns", `${census.cells} × 2 = ${census.cells * 2}`],
                ["Wires", String(census.edges * 3 + census.cells * 2)],
                ["Edges in each direction", census.directions.join(" + ")],
                ["Cell colors", census.colors.join(" · ")],
                ["Square diagonal would be", Math.SQRT2.toFixed(6)],
                ["Neighbor scale", neighborScale.toFixed(6)],
                ["Wall scale", wallScale.toFixed(6)],
                ["Saved map", `${proof.saved} bytes`],
                ["Reload mismatches", String(proof.mismatches)],
                ["This w", `min ${min}, max ${max}, mean ${mean.toFixed(1)}, center ${center}`],
              ] as const
            ).map(([label, value]) => (
              <tr key={label} className="border-b border-line last:border-b-0">
                <th scope="row" className="px-4 py-3 text-left font-normal text-muted sm:w-2/5">
                  {label}
                </th>
                <td className="px-4 py-3 font-mono">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <button
        type="button"
        onClick={saveMap}
        className="mt-4 min-h-11 rounded-card bg-brass px-4 font-semibold text-brass-ink"
      >
        Save the hex noise map
      </button>

      <section className="mt-6 rounded-card border border-line bg-surface p-4">
        <h2 className="text-lg font-semibold">Write the file into the cells</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Lattice order, three sheets, one byte per cell. Empty cells stay zero. Read copies the bytes back out. The
          drawn radius stays {HEX_RADIUS}. The code radius is the smallest disk that holds the file.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <label className="min-h-11 cursor-pointer rounded-card bg-brass px-4 py-3 font-semibold text-brass-ink">
            Write a file
            <input
              type="file"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onWrite(file);
                event.target.value = "";
              }}
            />
          </label>
          <label className="min-h-11 cursor-pointer rounded-card border border-line bg-surface-2 px-4 py-3 font-semibold">
            Read a code
            <input
              type="file"
              accept=".hx3c,application/octet-stream"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onRead(file);
                event.target.value = "";
              }}
            />
          </label>
        </div>
        <p className="mt-3 font-mono text-sm text-muted">{sliceNote}</p>
      </section>

      <p className="mt-4 break-all font-mono text-sm text-muted">
        Middle sheet, {mid.length} bytes: {mid.map((byte) => byte.toString(16).padStart(2, "0")).join("")}
      </p>
    </main>
  );
}
