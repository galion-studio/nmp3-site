import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import {
  FREQUENCY,
  HOST,
  OCTAVES,
  PACK_BYTES,
  SEED,
  SIDE,
  downloadBytes,
  getPack,
  getPackServer,
  planeBytes,
  planeReady,
  releaseHeader,
  startPack,
  subscribePack,
} from "@/lib/pack4";

export const Route = createFileRoute("/release")({ component: ReleasePage });

function ReleasePage() {
  const pack = useSyncExternalStore(subscribePack, getPack, getPackServer);
  const [hash, setHash] = useState("…");
  const header = useMemo(() => releaseHeader(), []);
  const z = 51;
  const w = 0;
  const sliceReady = pack.buffer !== null && planeReady(pack.planes, z, w);

  useEffect(() => {
    startPack();
    let stop = false;
    crypto.subtle.digest("SHA-256", header.slice()).then((buf) => {
      if (stop) return;
      const hex = [...new Uint8Array(buf)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      setHash(hex);
    });
    return () => {
      stop = true;
    };
  }, [header]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">P4D1 · 32 BYTES</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Release</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">The last payload of a full package is 110,487 bytes.</p>
        <p className="mt-3 max-w-2xl text-sm text-muted">A package of 2,097,152 bytes takes 6 witness transactions.</p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The release file is a 32-byte header. It names the square pack cube, side {SIDE}, {PACK_BYTES.toLocaleString()}{" "}
          bytes. It is not that cube, and it is not the hex disk. The cube is packed in the browser on the Pack tab. A
          slice is {SIDE * SIDE} bytes, one z–w plane.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The source of this release is public on <a href="/open" className="font-semibold text-brass">Open</a>. The license is MIT. A file is stored only when the gzip fits.
        </p>
      </header>

      <section className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">P4D1 header fields</caption>
          <tbody>
            <Row label="Magic" value="P4D1" />
            <Row label="Side" value={`${SIDE}, uint16`} />
            <Row label="L3 bytes" value={`${HOST.l3.toLocaleString()}, uint32`} />
            <Row label="Cube bytes" value={`${PACK_BYTES.toLocaleString()}, uint32`} />
            <Row label="Seed" value={`${SEED.toString(16)}, uint32`} />
            <Row label="Frequency" value={`${FREQUENCY}, float32`} />
            <Row label="Octaves" value={`${OCTAVES}, uint16`} />
            <Row label="SHA-256" value={hash} />
          </tbody>
        </table>
      </section>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded-card border border-brass bg-brass px-4 text-sm font-semibold text-brass-ink"
          onClick={() => downloadBytes(header, "p4d1-header.bin")}
        >
          Download header
        </button>
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded-card border border-line bg-surface-2 px-4 text-sm font-semibold disabled:opacity-40"
          disabled={!sliceReady || !pack.buffer}
          onClick={() => {
            if (!pack.buffer) return;
            downloadBytes(planeBytes(pack.buffer, z, w), `p4d1-z${z}-w${w}.bin`);
          }}
        >
          {sliceReady ? `Download z ${z}, w ${w}` : "Slice not packed yet"}
        </button>
      </div>
    </main>
  );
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
