import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ViewSwitch } from "@/components/ViewSwitch";
import { HEX_NOISE_MAP, hexProof, latticeNodes } from "@/lib/hex4";
import { hyperProof } from "@/lib/hyperhex";
import { prismProof } from "@/lib/hex3";
import { mathClaims } from "@/lib/mathproof";
import { HOST, NEXT_BYTES, PACK_BYTES, SIDE } from "@/lib/pack4";
import { proveSlice } from "@/lib/sliceio";
import { readCatalog, writeCatalog } from "@/lib/catalog";
import { DENSE_BYTES, MAP_BYTES, REFUSED_BYTES, denseFile, proveSeal, repeatedFile, writeSeal, type SealRun } from "@/lib/seal";

const HEX = hexProof(0);
const HYPER = hyperProof();
const PRISM = prismProof(1, 1);
const CLAIMS = mathClaims();
const HELD = CLAIMS.filter((claim) => claim.ok).length;

export const Route = createFileRoute("/poc")({ component: PocPage });

const PROOFS: { href: "/" | "/chain" | "/hex" | "/one" | "/solid" | "/hyper" | "/space" | "/volume" | "/pack" | "/live" | "/bench" | "/release" | "/math"; title: string; proof: string }[] = [
  {
    href: "/",
    title: "Field",
    proof: "Field paints the middle sheet from the one shared ROOF buffer (20308 bytes at time zero: 28-byte header plus 507 records of 40 bytes, 507 cells, middle sheet 169), and the witness ceiling used here is the measured 397,333 byte regtest payload, not a catalog guess.",
  },
  {
    href: "/chain",
    title: "Chain",
    proof: "Regtest, standardness on. SOURCE.md, 5,502 bytes, matched after data shards 0–3 were dropped. OP_RETURN accepted 99,859 bytes. The next witness byte past 397,333 was rejected.",
  },
  {
    href: "/hex",
    title: "Hex",
    proof: `${HEX.sheetCells} hex cells in the plane, ${latticeNodes().length} saved, ${HEX.planeDegree} equal edges. A square grid's diagonal is √2, and these edges are not. Reload mismatches: ${HEX.mismatches}. Hex paints the slice and the three sheets from the one shared ROOF buffer, 20308 bytes at time zero: 28-byte header plus 507 records of 40 bytes, 507 cells, middle sheet 169. Frequency ${HEX_NOISE_MAP.frequency}, one octave. For radius 7, the boundary of one sheet is 42 cells (6n), each of the three bond directions has 154 edges, cell colors (q - r) mod 3 are 55, 57, and 57, no plane bond joins two cells of the same color, and a column keeps q and r, so it keeps the color and is not a fourth direction in the plane. The pack cube is square and is not this lattice.`,
  },
  {
    href: "/one",
    title: "One",
    proof: "The prism is the same hexagon extruded. Side equals radius. Apothem is R √3 / 2. Height equals the radius.",
  },
  {
    href: "/solid",
    title: "Solid",
    proof: `${PRISM.vertices} vertices, ${PRISM.edges} edges, ${PRISM.faces} faces. Euler characteristic ${PRISM.euler}. ${PRISM.hexagons} hexagon caps and ${PRISM.rectangles} rectangular walls. The hexagon side equals the radius.`,
  },
  {
    href: "/hyper",
    title: "Hyper",
    proof: `${HYPER.vertices} vertices, ${HYPER.edges} edges, ${HYPER.degree} at each vertex. Both edge lengths are 1. The two directions at a vertex have dot product ${HYPER.orthogonal.toFixed(3)}. The drawn marks are hexagons: the four corners of a mark’s bounding square are empty.`,
  },
  {
    href: "/space",
    title: "Space",
    proof: "The three panels are the SIM1 frame; the same wasm writes the one shared 20308-byte ROOF buffer, 507 cells, slice 169.",
  },
  {
    href: "/volume",
    title: "Volume",
    proof: "One sparse cell at (5900, 88, 1200). The stored file is the occupied records, not the dense box those coordinates would imply.",
  },
  {
    href: "/pack",
    title: "Pack",
    proof: `${HOST.model}, L3 ${HOST.l3.toLocaleString()} bytes. Side ${SIDE} stores ${PACK_BYTES.toLocaleString()} uint8 samples. Side ${SIDE + 1} would be ${NEXT_BYTES.toLocaleString()} and does not fit.`,
  },
  {
    href: "/live",
    title: "Live",
    proof: "Live paints all 507 cells from the one shared ROOF buffer, 20308 bytes at time zero: 28-byte header plus 507 records of 40 bytes, middle sheet 169. Each holds q, r, u, the plane, the folded height, and the value. Play writes the shared clock. If space.wasm is missing, the same disk is drawn locally.",
  },
  {
    href: "/bench",
    title: "Benchmark",
    proof: `${HELD} of ${CLAIMS.length} identities are listed above. This page then times the noise, the packed planes, and one frame, checks that the cell is a hexagon rather than a square, and also checks the one shared ROOF buffer, 20308 bytes at time zero: 28-byte header plus 507 records of 40 bytes, 507 cells, middle sheet 169.`,
  },
  {
    href: "/math",
    title: "Math",
    proof: `${HELD} of ${CLAIMS.length} identities hold. They are listed on this page and on the Math tab. The plane map cancels: r is y divided by 3/2, then q is x/√3 minus half of r, and q + r + s is 0. One axial step has area 3√3/2, the same as the hexagon of circumradius 1. The neighbor (1, 0) has scale 2 and the shared wall has scale 1. A cell chain is u = −1, 0, 1, the step is +1, the pitch 23 is not the step, diskCount(7) = 169, two links per cell is 338, three sheets are 507 cells, 338 is not 507, the center vector is (0, 0), and the neighbor (1, 0) has x = √3 and the same step. Around one cell the bond steps are (1, 0), (1, −1), (0, −1), (−1, 0), (−1, 1), (0, 1), each axial() step has length √3, the six vectors sum to (0, 0), that is 6 links, the u-chain is 2 links, a sheet has 338 u-links, and 6 is not 2 and not 338. The slice is u = 0, the u-chain is −1, 0, 1 so the slice is the middle link only, the center plus the 6 neighbors (1, 0), (1, −1), (0, −1), (−1, 0), (−1, 1), (0, 1) is 7 cells, diskCount(1), the slice of radius 7 has diskCount(7) = 169 cells, 7 is not 169, and the other two u values are not on the slice. The sheet copies that bond chain three times, once on each layer. Seven columns make 21 cells, with 18 plane links and 14 u-links. 21 is not 507. A bond stays in its sector. Sector 0 is u = 0, sector 1 is u = −1, sector 2 is u = 1. The u-chain visits them as 1, then 0, then 2, so each step changes sector. Each sector holds 7 cells of the star. Chunk n uses sector n mod 3. The first six chunks use sectors 0, 1, 2, 0, 1, 2, which are the heights u = 0, −1, 1, 0, −1, 1. A chunk is not a cell.`,
  },
  {
    href: "/release",
    title: "Release",
    proof: "P4D1, 32 bytes, names the cube. The header is the release file. The cube itself stays in the pack buffer.",
  },
  {
    href: "/hex",
    title: "Slice",
    proof: "The middle sheet is a 169-byte pad, the file is gzipped, each compressed byte is XOR'd with that pad, and the package holds the compressed file; the 169 cells are the pad, not the file.",
  },
];

const SLICE_FILE =
  "fn step(x: u32) -> u32 { let mut a = x; for i in 0..32u32 { a = a.wrapping_mul(33).wrapping_add(i); } a }";

type SliceRun =
  | { status: "wait" }
  | { status: "ok"; raw: number; gzip: number; pack: number; pad: number; match: boolean }
  | { status: "err"; text: string };

type BiggerRun =
  | { status: "wait" }
  | { status: "ok"; big: SealRun; dense: SealRun; refused: string }
  | { status: "err"; text: string };

function BiggerCard() {
  const [run, setRun] = useState<BiggerRun>({ status: "wait" });

  useEffect(() => {
    let stop = false;
    (async () => {
      const big = await proveSeal(repeatedFile());
      const dense = await proveSeal(denseFile(DENSE_BYTES));
      let refused = "";
      try {
        await writeSeal(denseFile(REFUSED_BYTES, 0x41c64e6d));
        refused = "the random file was stored";
      } catch (error: unknown) {
        refused = error instanceof Error ? error.message : String(error);
      }
      return { big, dense, refused };
    })()
      .then((result) => {
        if (stop) return;
        setRun({ status: "ok", ...result });
      })
      .catch((error: unknown) => {
        if (stop) return;
        setRun({ status: "err", text: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      stop = true;
    };
  }, []);

  const line = (label: string, row: SealRun) =>
    `${label}: ${row.raw.toLocaleString("en-US")} bytes, gzip ${row.plainZip.toLocaleString("en-US")}, tag ${row.tag}, head ${row.head}, cipher ${row.cipher.toLocaleString("en-US")}, package ${row.packageBytes.toLocaleString("en-US")}, ${row.chunks} chunks, decrypt ${row.match ? "matches" : "does not match"}, one chunk ${row.repaired ? "matches" : "does not match"}, two chunks ${row.twoRepaired ? "match" : "do not match"}, wrong key ${row.wrongKeyFails ? "fails" : "opens"}, flipped byte ${row.tamperFails ? "fails" : "opens"}, second seal ${row.reseal ? "matches" : "does not match"}.`;

  return (
    <section className="mt-6 rounded-card border border-line bg-surface px-4 py-3">
      <h2 className="font-semibold">Bigger than the map</h2>
      <p className="mt-1 text-sm text-muted">
        The map is {MAP_BYTES.toLocaleString("en-US")} bytes. The file is gzipped, sealed with AES-256-GCM, then stored in the NMPK package. The passphrase is galion-heart-open.
      </p>
      {run.status === "err" ? (
        <p className="mt-1 font-mono text-xs text-muted">{run.text}</p>
      ) : run.status === "wait" ? (
        <p className="mt-1 font-mono text-xs text-muted">Sealing the files.</p>
      ) : (
        <>
          <p className="mt-1 font-mono text-xs text-muted">{line("Repeated line", run.big)}</p>
          <p className="mt-1 font-mono text-xs text-muted">{line("No repeated line", run.dense)}</p>
          <p className="mt-1 font-mono text-xs text-muted">
            Random {REFUSED_BYTES.toLocaleString("en-US")} bytes: {run.refused}.
          </p>
        </>
      )}
    </section>
  );
}

function SliceCard() {
  const [run, setRun] = useState<SliceRun>({ status: "wait" });

  useEffect(() => {
    let stop = false;
    const bytes = new TextEncoder().encode(SLICE_FILE);
    proveSlice(bytes, 0)
      .then((proved) => {
        if (stop) return;
        setRun({
          status: "ok",
          raw: proved.raw,
          gzip: proved.zip,
          pack: proved.packageBytes,
          pad: proved.pad,
          match: proved.match,
        });
      })
      .catch((error: unknown) => {
        if (stop) return;
        setRun({ status: "err", text: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      stop = true;
    };
  }, []);

  return (
    <section className="mt-6 rounded-card border border-line bg-surface px-4 py-3">
      <h2 className="font-semibold">Slice</h2>
      {run.status === "err" ? (
        <p className="mt-1 font-mono text-xs text-muted">{run.text}</p>
      ) : run.status === "wait" ? (
        <p className="mt-1 font-mono text-xs text-muted">Checking the round trip.</p>
      ) : (
        <p className="mt-1 font-mono text-xs text-muted">
          Raw bytes {run.raw}. Gzip bytes {run.gzip}. Package bytes {run.pack}. Pad bytes {run.pad}. Read{" "}
          {run.match ? "matches" : "does not match"}.
        </p>
      )}
    </section>
  );
}

type SectorRun =
  | { status: "wait" }
  | {
      status: "ok";
      raw: number;
      gzip: number;
      chunks: number;
      sectors: number;
      pack: number;
      match: boolean;
    }
  | { status: "err"; text: string };

function bytesMatch(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

function SectorsCard() {
  const [run, setRun] = useState<SectorRun>({ status: "wait" });

  useEffect(() => {
    let stop = false;
    const bytes = new TextEncoder().encode(SLICE_FILE);
    writeCatalog(bytes)
      .then(async (written) => {
        const restored = await readCatalog(written.file);
        if (stop) return;
        setRun({
          status: "ok",
          raw: written.info.raw,
          gzip: written.info.zip,
          chunks: written.info.chunks,
          sectors: written.info.sectors,
          pack: written.info.packageBytes,
          match: bytesMatch(bytes, restored),
        });
      })
      .catch((error: unknown) => {
        if (stop) return;
        setRun({ status: "err", text: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      stop = true;
    };
  }, []);

  return (
    <section className="mt-6 rounded-card border border-line bg-surface px-4 py-3">
      <h2 className="font-semibold">Sectors</h2>
      {run.status === "err" ? (
        <p className="mt-1 font-mono text-xs text-muted">{run.text}</p>
      ) : run.status === "wait" ? (
        <p className="mt-1 font-mono text-xs text-muted">Checking the round trip.</p>
      ) : (
        <p className="mt-1 font-mono text-xs text-muted">
          Raw bytes {run.raw}. Gzip bytes {run.gzip}. Chunks {run.chunks}. Sectors {run.sectors}. Package bytes{" "}
          {run.pack}. Read {run.match ? "matches every byte" : "does not match every byte"}.
        </p>
      )}
    </section>
  );
}

function PocPage() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">WHAT WAS ACTUALLY CHECKED</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Proofs</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The ladder is 44 bytes plus 32 bytes a record. 1184 records are 37932 bytes. It is an address, not a stored file.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          {HELD} of {CLAIMS.length} math identities hold. Under them, each tab states the limit of what was checked.
        </p>
      </header>
      <BiggerCard />
      <SliceCard />
      <SectorsCard />
      <p className="mt-1 font-mono text-xs text-muted">
        The card above is this measurement. A repeated line shrinks under gzip. A file with no repeated line does not. One missing chunk is rebuilt from PAR1 and PAR2, then the same passphrase decrypts it.
      </p>
      <ol className="mt-6 grid gap-3">
        {CLAIMS.map((claim, index) => (
          <li key={claim.title} className="rounded-card border border-line bg-surface px-4 py-3">
            <h2 className="font-semibold">
              {index + 1}. {claim.ok ? "Holds" : "Fails"}. {claim.title}
            </h2>
            <p className="mt-1 font-mono text-xs text-muted">
              {claim.got}. Expected {claim.expect}.
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-muted">
        The pictures and the checks are in the public archive on{" "}
        <Link to="/open" className="font-semibold text-brass">
          Open
        </Link>
        . The license is MIT.
      </p>
      <ul className="mt-6 grid gap-3">
        {PROOFS.map((item) => (
          <li key={`${item.href}-${item.title}`} className="rounded-card border border-line bg-surface px-4 py-3">
            <Link to={item.href} className="text-lg font-semibold text-brass">
              {item.title}
            </Link>
            <p className="mt-1 text-sm text-muted">{item.proof}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
