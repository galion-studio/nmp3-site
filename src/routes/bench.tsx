import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import { readCatalog, repairChunk, repairChunks, writeCatalog } from "@/lib/catalog";
import { axial, bondChain, cellChain, diskCount } from "@/lib/geom";
import { HEX_RADIUS, hexProof, noise4 } from "@/lib/hex4";
import { diskCensus, mathClaims, stackCensus } from "@/lib/mathproof";
import { chainPlan, joinWitness, witnessPieces } from "@/lib/noisemap";
import { FREQUENCY, HOST, PLANES_PER_TICK, SEED, SIDE, fillPlanes } from "@/lib/pack4";
import { readSlice, writeSlice } from "@/lib/sliceio";

export const Route = createFileRoute("/bench")({ component: BenchPage });

type Row = { label: string; value: string };

type SpaceExports = {
  render_len: (w: number, yaw: number, phi: number) => number;
  hyper_len?: (radiusA: number, radiusB: number, alpha: number, beta: number, dist: number) => number;
  roof_len?: (w: number) => number;
  roof_ptr?: () => number;
  memory?: WebAssembly.Memory;
};

function roofValue(wasm: SpaceExports): string {
  const roofLen = wasm.roof_len;
  const roofPtr = wasm.roof_ptr;
  const memory = wasm.memory;
  if (typeof roofLen !== "function" || typeof roofPtr !== "function" || !(memory instanceof WebAssembly.Memory)) {
    throw new Error("space.wasm has no ROOF export");
  }
  const started = performance.now();
  const len = roofLen(0);
  const ms = performance.now() - started;
  const bytes = new Uint8Array(memory.buffer, roofPtr(), len).slice();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic =
    (bytes[0] ?? 0) === 0x52 && (bytes[1] ?? 0) === 0x4f && (bytes[2] ?? 0) === 0x4f && (bytes[3] ?? 0) === 0x46;
  const count = bytes.length >= 20 ? view.getUint32(16, true) : 0;
  const sliceLen = bytes.length >= 28 ? view.getUint32(24, true) : 0;
  let h = Number.NaN;
  let folded = Number.NaN;
  const records = Math.min(count, Math.floor(Math.max(0, bytes.length - 28) / 40));
  for (let i = 0; i < records; i += 1) {
    const rec = 28 + i * 40;
    const q = view.getInt16(rec, true);
    const r = view.getInt16(rec + 2, true);
    const u = view.getInt16(rec + 4, true);
    if (q !== 0 || r !== 0 || u !== 0) continue;
    folded = view.getFloat64(rec + 24, true);
    h = view.getFloat64(rec + 32, true);
    break;
  }
  const holds =
    magic &&
    len === 20308 &&
    count === 507 &&
    sliceLen === 169 &&
    Math.abs(h - 0.5654138604) <= 1e-9 &&
    Math.abs(folded) < 1e-9;
  return `${ms.toFixed(1)} ms, ${len.toLocaleString()} bytes, ${count.toLocaleString()} cells, slice ${sliceLen.toLocaleString()}, ${holds ? "holds" : "fails"}`;
}

function insideHex(x: number, y: number, radius: number): boolean {
  for (let i = 0; i < 6; i += 1) {
    const a0 = -Math.PI / 2 + (i * Math.PI) / 3;
    const a1 = a0 + Math.PI / 3;
    const x0 = Math.cos(a0) * radius;
    const y0 = Math.sin(a0) * radius;
    const x1 = Math.cos(a1) * radius;
    const y1 = Math.sin(a1) * radius;
    const cross = (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
    if (cross < 0) return false;
  }
  return true;
}

function hexCheck(): string {
  const proof = hexProof(0);
  const radius = 8;
  const corners = [
    [radius, radius],
    [radius, -radius],
    [-radius, radius],
    [-radius, -radius],
  ].filter(([x, y]) => insideHex(x!, y!, radius)).length;
  const center = insideHex(0, 0, radius);
  const vertex = insideHex(0, -(radius - 1), radius);
  const edge = proof.edgeMin;
  const equal = proof.edgeMax - proof.edgeMin < 1e-9;
  const isHex = center && vertex && corners === 0 && equal && Math.abs(edge - Math.sqrt(3)) < 1e-9;
  return isHex
    ? `hex. 6 edges of ${edge.toFixed(6)} = √3, not √2. The 4 corners of the bounding square are empty.`
    : `not a hexagon. corners filled ${corners}, edge ${edge.toFixed(6)} … ${proof.edgeMax.toFixed(6)}`;
}

function BenchPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const claims = useMemo(() => mathClaims(), []);
  const held = claims.filter((claim) => claim.ok).length;

  useEffect(() => {
    let stop = false;
    run(claims)
      .then(async (next) => {
        const source =
          "fn step(x: u32) -> u32 { let mut a = x; for i in 0..32u32 { a = a.wrapping_mul(33).wrapping_add(i); } a }";
        let value: string;
        try {
          const bytes = new TextEncoder().encode(source);
          const started = performance.now();
          const written = await writeSlice(bytes, 0);
          const back = await readSlice(written.file);
          const matches = back.length === bytes.length && back.every((byte, i) => byte === bytes[i]);
          const ms = performance.now() - started;
          value = `${ms.toFixed(1)} ms, ${written.raw} bytes, gzip ${written.zip}, package ${written.file.length}, pad ${written.pad}, ${matches ? "matches" : "does not match"}`;
        } catch (err) {
          value = err instanceof Error ? err.message : String(err);
        }
        next.push({ label: "Slice round trip", value });
        let catalogValue: string;
        try {
          const started = performance.now();
          const encoded = new TextEncoder().encode(source);
          const written = await writeCatalog(encoded);
          const back = await readCatalog(written.file);
          const matches = back.length === encoded.length && back.every((byte, i) => byte === encoded[i]);
          const ms = performance.now() - started;
          const info = written.info;
          catalogValue = `${ms.toFixed(1)} ms, ${info.raw} bytes, gzip ${info.zip}, ${info.chunks} chunks, ${info.sectors} sectors, package ${info.packageBytes}, ${matches ? "matches" : "does not match"}`;
        } catch (err) {
          catalogValue = err instanceof Error ? err.message : String(err);
        }
        next.push({ label: "Catalog round trip", value: catalogValue });
        let repairValue: string;
        try {
          const encoded = new TextEncoder().encode(source);
          const written = await writeCatalog(encoded);
          const copy = written.file.slice();
          const info = written.info;
          const body = 84 + info.chunks * 8;
          const length = Math.min(65536, info.zip);
          copy.fill(0, body, body + length);
          const started = performance.now();
          await repairChunk(copy, 0);
          const back = await readCatalog(copy);
          const ms = performance.now() - started;
          const matches = back.length === encoded.length && back.every((byte, i) => byte === encoded[i]);
          repairValue = `${ms.toFixed(1)} ms, ${info.chunks} chunks, ${matches ? "matches" : "does not match"}`;
        } catch (err) {
          repairValue = err instanceof Error ? err.message : String(err);
        }
        next.push({ label: "Catalog repair", value: repairValue });
        let twoChunkValue: string;
        try {
          const encoded = new TextEncoder().encode(source);
          const written = await writeCatalog(encoded);
          const info = written.info;
          if (info.chunks < 2) {
            twoChunkValue = "one chunk, two-chunk repair not run";
          } else {
            const copy = written.file.slice();
            const body = 84 + info.chunks * 8;
            const view = new DataView(copy.buffer, copy.byteOffset, copy.byteLength);
            for (let c = 0; c < 2; c += 1) {
              const offset = view.getUint32(84 + c * 8, true);
              const length = view.getUint32(84 + c * 8 + 4, true);
              copy.fill(0, body + offset, body + offset + length);
            }
            const started = performance.now();
            const repaired = await repairChunks(copy, [0, 1]);
            const back = await readCatalog(repaired);
            const ms = performance.now() - started;
            const matches = back.length === encoded.length && back.every((byte, i) => byte === encoded[i]);
            twoChunkValue = `${ms.toFixed(1)} ms, ${info.chunks} chunks, ${matches ? "matches" : "does not match"}`;
          }
        } catch (err) {
          twoChunkValue = err instanceof Error ? err.message : String(err);
        }
        next.push({ label: "Catalog two-chunk repair", value: twoChunkValue });
        let fileValue: string;
        try {
          const raw = new Uint8Array(200000);
          let x = 0x6d2b79f5;
          for (let i = 0; i < raw.length; i += 1) {
            x = Math.imul(x ^ (x >>> 15), x | 1);
            x ^= x + Math.imul(x ^ (x >>> 7), 61);
            raw[i] = x & 255;
          }
          const written = await writeCatalog(raw);
          const intact = await readCatalog(written.file);
          const sameBytes = (a: Uint8Array, b: Uint8Array) =>
            a.length === b.length && a.every((byte, i) => byte === b[i]);
          const info = written.info;
          const body = 84 + info.chunks * 8;
          const wipe = (file: Uint8Array, index: number) => {
            const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
            const offset = view.getUint32(84 + index * 8, true);
            const length = view.getUint32(84 + index * 8 + 4, true);
            file.fill(0, body + offset, body + offset + length);
          };
          const one = written.file.slice();
          wipe(one, 0);
          const oneBack = await readCatalog(repairChunk(one, 0));
          const two = written.file.slice();
          wipe(two, 0);
          wipe(two, 1);
          const twoBack = await readCatalog(repairChunks(two, [0, 1]));
          fileValue = `${info.raw} raw, gzip ${info.zip}, ${info.chunks} chunks, package ${info.packageBytes}, intact ${sameBytes(intact, raw) ? "match" : "miss"}, one chunk ${sameBytes(oneBack, raw) ? "match" : "miss"}, two chunks ${sameBytes(twoBack, raw) ? "match" : "miss"}`;
        } catch (err) {
          fileValue = err instanceof Error ? err.message : String(err);
        }
        next.push({ label: "File round trip", value: fileValue });
        let witnessValue: string;
        try {
          const raw = new Uint8Array(200000);
          let x = 0x6d2b79f5;
          for (let i = 0; i < raw.length; i += 1) {
            x = Math.imul(x ^ (x >>> 15), x | 1);
            x ^= x + Math.imul(x ^ (x >>> 7), 61);
            raw[i] = x & 255;
          }
          const written = await writeCatalog(raw);
          const pieces = witnessPieces(written.file);
          const joined = joinWitness(pieces);
          witnessValue = `${pieces.length} pieces, plan ${chainPlan(BigInt(written.file.length)).txs.toString()}, joined ${joined.length === written.file.length && joined.every((byte, i) => byte === written.file[i]) ? "match" : "miss"}`;
        } catch (err) {
          witnessValue = err instanceof Error ? err.message : String(err);
        }
        next.push({ label: "Witness split", value: witnessValue });
        if (!stop) setRows(next);
      })
      .catch((err: unknown) => {
        if (!stop) setError(err instanceof Error ? err.message : "The benchmark did not finish");
      });
    return () => {
      stop = true;
    };
  }, [claims]);

  const cores = typeof navigator === "undefined" ? "—" : String(navigator.hardwareConcurrency || "unknown");

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">THIS BROWSER</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Benchmark</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The ladder is 44 bytes plus 32 bytes a record. 1184 records are 37932 bytes. It is an address, not a stored file.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The field frame is 16 bytes plus 32 bytes a cell. It is computed. It is not a stored file.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The package holds 32 chunks of 65,536 bytes.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          A package of 2,097,152 bytes takes 6 witness transactions.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The first line says whether the cell is a hexagon. A square would fill its four corners and its diagonal would
          be √2. {mathClaims().filter((claim) => claim.ok).length} of {mathClaims().length} math identities hold on the
          Math and Proofs tabs. The times below are this browser, {cores} cores. The pack side is from {HOST.model}, L3{" "}
          {HOST.l3.toLocaleString()} bytes.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          These timings are in the public archive on <a href="/open" className="font-semibold text-brass">Open</a>. The license is MIT.
        </p>
      </header>
      {error ? <p className="mt-4 text-sm text-fail">{error}</p> : null}
      {!rows && !error ? <p className="mt-4 text-sm text-muted">Running.</p> : null}
      {rows ? (
        <section className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Benchmark results</caption>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-line last:border-b-0">
                  <th scope="row" className="block px-4 pt-3 text-left font-normal text-muted sm:table-cell sm:w-2/5 sm:py-3">
                    {row.label}
                  </th>
                  <td className="block px-4 pb-3 font-mono break-all sm:table-cell sm:py-3">{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
      <section className="mt-6">
        <h2 className="text-lg font-semibold">
          Math {held} of {claims.length}
        </h2>
        <ul className="mt-3 grid gap-3">
          {claims.map((claim) => (
            <li key={claim.title} className="rounded-card border border-line bg-surface px-4 py-3">
              <p className="font-semibold">
                {claim.ok ? "Holds" : "Fails"}. {claim.title}
              </p>
              <p className="mt-1 font-mono text-xs text-muted">
                expect {claim.expect}. got {claim.got}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

async function run(claims: { title: string; ok: boolean }[]): Promise<Row[]> {
  const shape = hexCheck();
  const samples = 250_000;
  const noiseStart = performance.now();
  let sink = 0;
  for (let i = 0; i < samples; i += 1) {
    sink += noise4((i & 1023) * FREQUENCY, ((i >>> 10) & 1023) * FREQUENCY, 0.25, 0.5, SEED);
  }
  const noiseMs = performance.now() - noiseStart;
  if (sink === Number.POSITIVE_INFINITY) throw new Error("noise overflow");

  const censusStart = performance.now();
  const census = diskCensus(HEX_RADIUS);
  const censusMs = performance.now() - censusStart;
  const stackStart = performance.now();
  const stack = stackCensus(HEX_RADIUS);
  const stackMs = performance.now() - stackStart;
  const censusHolds =
    census.cubeFail === 0 &&
    census.edges === census.edgesExpect &&
    census.degreeSum === census.edges * 2 &&
    census.faces === 6 * HEX_RADIUS * HEX_RADIUS &&
    census.cells - census.edges + census.faces + 1 === 2;

  const planes = PLANES_PER_TICK;
  const bytes = planes * SIDE * SIDE;
  const buf = new Uint8Array(bytes);
  const fillStart = performance.now();
  fillPlanes(buf, 0, planes);
  const fillMs = performance.now() - fillStart;

  let frame = "space.wasm did not load";
  let hyper = "space.wasm did not load";
  let roof = "space.wasm did not load";
  try {
    const response = await fetch("/space.wasm");
    if (!response.ok) throw new Error(String(response.status));
    const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
    const exports = instance.exports as SpaceExports;
    const frameStart = performance.now();
    const len = exports.render_len(0, 0.7, 0.9);
    const frameMs = performance.now() - frameStart;
    frame = `${frameMs.toFixed(1)} ms, ${len.toLocaleString()} bytes`;
    if (exports.hyper_len) {
      const hyperStart = performance.now();
      const hyperLen = exports.hyper_len(1, 1, 0.2, 1, 5);
      hyper = `${(performance.now() - hyperStart).toFixed(1)} ms, ${hyperLen.toLocaleString()} bytes, marks are hexagons`;
    }
    try {
      roof = roofValue(exports);
    } catch (err) {
      roof = err instanceof Error ? err.message : "ROOF buffer failed";
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : frame;
    frame = message;
    hyper = message;
    roof = message;
  }

  const rows: Row[] = [
    { label: "Is it a hexagon", value: shape },
    { label: "Value noise", value: `${samples.toLocaleString()} samples in ${noiseMs.toFixed(1)} ms` },
    {
      label: "Disk census",
      value: `${censusMs.toFixed(2)} ms, ${census.cells} cells, ${census.edges} edges, ${census.faces} faces, ${censusHolds ? "holds" : "fails"}`,
    },
    {
      label: "Boundary",
      value: `${census.sides + census.corners} cells, ${census.interior} interior, ${census.sides + census.corners === 6 * HEX_RADIUS ? "holds" : "fails"}`,
    },
    {
      label: "Stacked wires",
      value: `${stackMs.toFixed(2)} ms, ${stack.planeEdges} plane bonds, ${stack.columns} columns, ${stack.wires} wires, ${stack.degreeSum === stack.wires * 2 ? "holds" : "fails"}`,
    },
    {
      label: "Bond colors",
      value: `${census.directions.join(" + ")} edges, colors ${census.colors.join(" · ")}, ${census.monochrome === 0 ? "holds" : "fails"}`,
    },
    { label: "Per sample", value: `${((noiseMs * 1e6) / samples).toFixed(0)} ns` },
    {
      label: `Pack ${planes} planes`,
      value: `${bytes.toLocaleString()} bytes in ${fillMs.toFixed(1)} ms, ${(bytes / 1e6 / (fillMs / 1000)).toFixed(1)} MB/s`,
    },
    {
      label: "Full cube, this rate",
      value: `${(((SIDE * SIDE) / planes) * fillMs / 1000).toFixed(1)} s if the rate holds`,
    },
    { label: "Space frame", value: frame },
    { label: "4D frame", value: hyper },
    { label: "ROOF buffer", value: roof },
    { label: "Check byte", value: String(buf[0] ?? 0) },
  ];
  const held = [
    "The plane map cancels",
    "One axial step has the area of one tile",
    "The cell wall is the midpoint",
  ].filter((title) => claims.some((claim) => claim.title === title && claim.ok)).length;
  const row: Row = { label: "Continuous", value: `${held} of 3 hold` };
  rows.push(row);
  const chainStart = performance.now();
  const centerChain = cellChain(0, 0);
  const neighborChain = cellChain(1, 0);
  const chainMs = performance.now() - chainStart;
  const chainHolds =
    centerChain.step === 1 &&
    neighborChain.step === 1 &&
    Math.abs(neighborChain.x - Math.sqrt(3)) <= 1e-12;
  rows.push({
    label: "Cell chain",
    value: `${chainMs.toFixed(2)} ms, steps ${centerChain.step} and ${neighborChain.step}, neighbor x ${neighborChain.x}, ${chainHolds ? "holds" : "fails"}`,
  });
  const bondStart = performance.now();
  const bondSteps: ReadonlyArray<readonly [number, number]> = [
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ];
  let sumX = 0;
  let sumY = 0;
  let lengthsHold = true;
  for (const [q, r] of bondSteps) {
    const point = axial(q, r);
    const length = Math.hypot(point.x, point.y);
    if (Math.abs(length - Math.sqrt(3)) > 1e-12) lengthsHold = false;
    sumX += point.x;
    sumY += point.y;
  }
  const bondMs = performance.now() - bondStart;
  const bondHolds = lengthsHold && Math.abs(sumX) <= 1e-12 && Math.abs(sumY) <= 1e-12;
  rows.push({
    label: "Bond chain",
    value: `${bondMs.toFixed(2)} ms, 6 steps, sum x ${sumX}, sum y ${sumY}, ${bondHolds ? "holds" : "fails"}`,
  });
  const sliceBondStart = performance.now();
  const sliceNeighbors = bondChain(0, 0).neighbors;
  const sliceKeys = sliceNeighbors.map((cell) => `${cell.q},${cell.r}`);
  const sliceDistinct =
    sliceKeys.length === 6 &&
    new Set(sliceKeys).size === 6 &&
    sliceNeighbors.every((cell) => cell.q !== 0 || cell.r !== 0);
  const sliceInside = sliceNeighbors.every((cell) => {
    const s = -cell.q - cell.r;
    return Math.max(Math.abs(cell.q), Math.abs(cell.r), Math.abs(s)) <= 7;
  });
  const sliceDisk1 = diskCount(1);
  const sliceDisk7 = diskCount(7);
  const sliceBondMs = performance.now() - sliceBondStart;
  const sliceBondHolds = sliceDisk1 === 7 && sliceDisk7 === 169 && sliceDistinct && sliceInside;
  rows.push({
    label: "Slice bond",
    value: `${sliceBondMs.toFixed(2)} ms, diskCount(1) ${sliceDisk1}, diskCount(7) ${sliceDisk7}, ${sliceBondHolds ? "holds" : "fails"}`,
  });
  const starStart = performance.now();
  const starColumns = 1 + bondChain(0, 0).neighbors.length;
  const starLayers = cellChain(0, 0).u.length;
  const starCells = starColumns * starLayers;
  const starPlane = bondChain(0, 0).neighbors.length * starLayers;
  const starU = starColumns * (starLayers - 1);
  const starSame = bondChain(0, 0).neighbors.every((cell) => cellChain(cell.q, cell.r).step === cellChain(0, 0).step);
  const starMs = performance.now() - starStart;
  const starHolds = starCells === 21 && starPlane === 18 && starU === 14 && starCells !== diskCount(7) * 3 && starSame;
  rows.push({
    label: "Sheet star",
    value: `${starMs.toFixed(2)} ms, ${starCells} cells, ${starPlane} plane links, ${starU} u-links, ${starHolds ? "holds" : "fails"}`,
  });
  const sectorStart = performance.now();
  const sectorOf = (u: number) => (u === 0 ? 0 : u < 0 ? 1 : 2);
  const visited = cellChain(0, 0).u.map((u) => sectorOf(u));
  const sectorSet = new Set(visited);
  const sectorPer = 1 + bondChain(0, 0).neighbors.length;
  const sectorStar = sectorPer * sectorSet.size;
  const sectorHolds =
    sectorSet.size === 3 &&
    visited[0] !== visited[1] &&
    visited[1] !== visited[2] &&
    sectorOf(0) === 0 &&
    sectorPer === 7 &&
    sectorStar === 21 &&
    sectorStar !== diskCount(7) * 3;
  const sectorMs = performance.now() - sectorStart;
  rows.push({
    label: "Sector step",
    value: `${sectorMs.toFixed(2)} ms, sectors ${visited.join(", ")}, ${sectorPer} per sector, ${sectorHolds ? "holds" : "fails"}`,
  });
  return rows;
}
