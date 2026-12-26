import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Box, KeyRound, ShieldCheck } from "lucide-react";
import { ViewSwitch } from "@/components/ViewSwitch";
import { CellPreview } from "@/components/CellPreview";
import { SliceSheet } from "@/components/SliceSheet";
import { SectorRow } from "@/components/SectorRow";
import { ChunkRow } from "@/components/ChunkRow";
import { readCatalog, writeCatalog } from "@/lib/catalog";
import { useTime } from "@/lib/time";
import {
  HEART_BYTES,
  MAX_LAYERS,
  SPAN_200GB,
  STEPS,
  WITNESS_PAYLOAD,
  chainPlan,
  buildHeartPackage,
  extractEmbedded,
  edgeFor,
  formatBytes,
  formatRatio,
  generatePackage,
  packStack,
  stackByte,
  type NoiseMap,
  type StackReport,
} from "@/lib/noisemap";

export const Route = createFileRoute("/field")({ component: Home });

const START: NoiseMap = {
  seed: 0x4b4b5233,
  octaves: 5,
  frequency: 1.7,
  persistence: 0.55,
  lacunarity: 2,
  grid: 96,
  virtualBytes: 200 * 1024 * 1024 * 1024,
};

function Home() {
  const [layers, setLayers] = useState<NoiseMap[]>([START]);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<StackReport | null>(null);
  const [offsetText, setOffsetText] = useState("0");
  const [kind, setKind] = useState<"raw" | "svox">("raw");
  const [countText, setCountText] = useState("4096");
  const [genError, setGenError] = useState<string | null>(null);
  const [dropNote, setDropNote] = useState<string | null>(null);
  const [packageNote, setPackageNote] = useState<string | null>(null);
  const [shipped, setShipped] = useState<string | null>(null);
  const [fieldW, setFieldW] = useTime();
  const map = layers[Math.min(active, layers.length - 1)] ?? START;

  const firstByte = stackByte(layers, 0n);
  const lastByte = stackByte(layers, SPAN_200GB - 1n);

  useEffect(() => {
    let stop = false;
    fetch("/heart-file.bin")
      .then((res) => {
        if (!res.ok) throw new Error("The shipped package is not available");
        return res.arrayBuffer();
      })
      .then((buf) => extractEmbedded(new Uint8Array(buf)))
      .then(async (loaded) => {
        const text = new TextDecoder().decode(loaded.bytes);
        const digest = await crypto.subtle.digest("SHA-256", loaded.bytes.slice());
        const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
        const end = stackByte(loaded.layers, SPAN_200GB - 1n);
        if (stop) return;
        const ok = text.startsWith("# Heart source");
        setShipped(
          ok
            ? `Recovered ${loaded.bytes.length.toLocaleString("en-US")} bytes of SOURCE.md from the shipped package. SHA-256 ${sha}. The byte at the end of the 200 GB span is ${end}, and it is generated, not part of that file.`
            : "The shipped package did not restore SOURCE.md.",
        );
      })
      .catch((err: unknown) => {
        if (!stop) setShipped(err instanceof Error ? err.message : "The shipped package did not open");
      });
    return () => {
      stop = true;
    };
  }, []);
  const packed = report?.packed.length ?? 0;
  const ratio = packed > 0 ? map.virtualBytes / packed : 0;

  function generate() {
    setGenError(null);
    try {
      const offset = BigInt(offsetText.trim());
      const count = Number(countText);
      const bytes = generatePackage(layers, kind, offset, count);
      const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      const blob = new Blob([ab], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = kind === "svox" ? "span.svox" : "span.bin";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not generate that package");
    }
  }

  async function seal() {
    setBusy(true);
    setError(null);
    try {
      setReport(await packStack(layers));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pack failed");
    } finally {
      setBusy(false);
    }
  }

  function saveFile(bytes: Uint8Array, name: string) {
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const url = URL.createObjectURL(new Blob([ab], { type: "application/octet-stream" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function buildPackage() {
    setBusy(true);
    setError(null);
    setPackageNote(null);
    try {
      const built = await buildHeartPackage(layers.map((layer) => ({ ...layer, virtualBytes: Number(SPAN_200GB) })));
      saveFile(built.file, "heart-package.bin");
      setPackageNote(
        `Package is ${built.file.length.toLocaleString("en-US")} bytes for ${layers.length} stacked map${layers.length === 1 ? "" : "s"}. Lattice HEX3. Packed recipe ${built.packed.length.toLocaleString("en-US")} bytes. Witness transactions: ${built.txs.toString()}. It generates the 200 GB span. It does not contain a dropped 200 GB file.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Package failed");
    } finally {
      setBusy(false);
    }
  }

  async function onFile(file: File) {
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    const hrtp = head[0] === 0x48 && head[1] === 0x52 && head[2] === 0x54 && head[3] === 0x50;
    const nmpk = head[0] === 0x4e && head[1] === 0x4d && head[2] === 0x50 && head[3] === 0x4b;
    if (hrtp) {
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        const loaded = await extractEmbedded(buf);
        setLayers(loaded.layers);
        setActive(0);
        setReport(null);
        if (loaded.bytes.length > 0) {
          saveFile(loaded.bytes, `${file.name.replace(/\.bin$/i, "")}-file.bin`);
          setDropNote(
            `Recovered ${loaded.bytes.length.toLocaleString("en-US")} file bytes from the noise in ${file.name}.`,
          );
        } else {
          setDropNote(`Loaded ${loaded.layers.length} stacked map${loaded.layers.length === 1 ? "" : "s"} from ${file.name}.`);
        }
      } catch (err) {
        setDropNote(err instanceof Error ? err.message : "Could not open that package");
      }
      return;
    }
    if (nmpk) {
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        const restored = await readCatalog(buf);
        const name = file.name.replace(/\.nmpk$/i, "") || "restored.bin";
        saveFile(restored, name);
        setDropNote(`Restored ${restored.length.toLocaleString("en-US")} bytes from ${file.name}.`);
      } catch (err) {
        setDropNote(err instanceof Error ? err.message : "Could not read that catalog");
      }
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const written = await writeCatalog(bytes);
      const restored = await readCatalog(written.file);
      if (restored.length !== bytes.length) throw new Error("Catalog read did not match every byte");
      for (let i = 0; i < bytes.length; i += 1) {
        if (restored[i] !== bytes[i]) throw new Error("Catalog read did not match every byte");
      }
      saveFile(written.file, `${file.name}.nmpk`);
      const info = written.info;
      setDropNote(
        `${file.name}: raw ${info.raw.toLocaleString("en-US")} bytes, gzip ${info.zip.toLocaleString("en-US")} bytes, ${info.chunks.toLocaleString("en-US")} chunks, ${info.sectors.toLocaleString("en-US")} sectors, package ${info.packageBytes.toLocaleString("en-US")} bytes. Witness transactions: ${chainPlan(BigInt(info.packageBytes)).txs.toString()}. One or two missing chunks can be rebuilt from the PAR1 and PAR2 blocks. A third missing chunk cannot.`,
      );
    } catch (err) {
      setDropNote(err instanceof Error ? err.message : "Could not store that file");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 flex items-center gap-2 font-mono text-xs tracking-widest text-brass">
          <img src="/nmp3-word.png" alt="NMP3" className="h-5 w-auto" />
          <span>· NOISE, MAP, PLANE, THREE SHEETS</span>
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Hex field</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Noise is the field. The map is the recipe that rebuilds it. The plane is where each cell sits. Three is the
          sheet count and the three bond directions. The honeycomb is this sector. Gzip, then AES-GCM, seals the
          recipe. A witness holds 397,333 bytes. The package does not contain a 200 GB file.
        </p>
      </header>

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Heart budget" value={formatBytes(HEART_BYTES)} />
        <Stat label="Packed map" value={report ? formatBytes(packed) : "—"} />
        <Stat label="Write-out" value={formatBytes(map.virtualBytes)} />
      </section>

      <section className="mt-4 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-semibold">2 MB package, or the real chain cost</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          The file is gzipped, split into 64 KB chunks across 3 sectors, and written only when the gzip fits in 2 MB.
          A larger gzip is not stored. A 200 GB file does not fit in that package. The transaction count uses the
          measured witness payload of {WITNESS_PAYLOAD.toLocaleString("en-US")} bytes.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={buildPackage}
            disabled={busy}
            className="min-h-11 rounded-card bg-brass px-4 font-semibold text-brass-ink disabled:opacity-60"
          >
            {busy ? "Building…" : "Build the 2 MB package"}
          </button>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-card border border-line bg-surface-2 px-4 font-semibold">
            Drop a file
            <input
              type="file"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFile(file);
              }}
            />
          </label>
        </div>
        {packageNote ? <p className="mt-3 text-sm text-ok">{packageNote}</p> : null}
        {dropNote ? <p className="mt-3 text-sm">{dropNote}</p> : null}
        {shipped ? <p className="mt-3 break-all text-sm text-ok">{shipped}</p> : null}
      </section>

      <section className="mt-4 overflow-hidden rounded-card border border-line bg-surface">
        <CellPreview w={fieldW} />
        <SliceSheet w={fieldW} />
        <SectorRow w={fieldW} />
        <ChunkRow />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-sm">
          <label className="flex min-w-48 items-center gap-3 font-mono text-brass">
            w {fieldW.toFixed(2)}
            <input type="range" min={-2} max={2} step={0.01} value={fieldW} onChange={(event) => setFieldW(Number(event.target.value))} />
          </label>
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-5">
        <div className="rounded-card border border-line bg-surface p-4 sm:p-5 lg:col-span-3">
          <h2 className="text-lg font-semibold">Step the field</h2>
          <p className="mt-1 text-sm text-muted">
            Each step changes how large the field would be if every voxel were stored. The packed map does not
            grow. A {formatBytes(HEART_BYTES)} heart still has room.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STEPS.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setLayers((prev) => prev.map((layer) => ({ ...layer, virtualBytes: step.virtual })))}
                className={
                  "min-h-11 rounded-card border px-3 py-2 text-left text-sm " +
                  (map.virtualBytes === step.virtual
                    ? "border-brass bg-brass text-brass-ink"
                    : "border-line bg-surface-2 text-fg")
                }
              >
                {step.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">
            {STEPS.find((s) => s.virtual === map.virtualBytes)?.note} Edge of a cubic uint8 volume:{" "}
            {edgeFor(map.virtualBytes).toLocaleString()} voxels.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {layers.map((layer, i) => (
              <button
                key={`${layer.seed}-${i}`}
                type="button"
                onClick={() => setActive(i)}
                className={
                  "min-h-11 rounded-card border px-3 text-sm font-semibold " +
                  (i === Math.min(active, layers.length - 1)
                    ? "border-brass bg-brass text-brass-ink"
                    : "border-line bg-surface-2 text-fg")
                }
              >
                Map {i + 1}
              </button>
            ))}
            <button
              type="button"
              disabled={layers.length >= MAX_LAYERS}
              onClick={() =>
                setLayers((prev) => {
                  if (prev.length >= MAX_LAYERS) return prev;
                  const base = prev[prev.length - 1];
                  return [
                    ...prev,
                    {
                      ...base,
                      seed: (base.seed + 0x9e3779b9) >>> 0,
                      frequency: Math.min(8, base.frequency * 1.37),
                    },
                  ];
                })
              }
              className="min-h-11 rounded-card border border-line bg-surface-2 px-3 text-sm font-semibold disabled:opacity-50"
            >
              Add map
            </button>
            <button
              type="button"
              disabled={layers.length < 2}
              onClick={() => {
                setLayers((prev) => {
                  if (prev.length < 2) return prev;
                  const index = Math.min(active, prev.length - 1);
                  return prev.filter((_, i) => i !== index);
                });
                setActive(0);
              }}
              className="min-h-11 rounded-card border border-line bg-surface-2 px-3 text-sm font-semibold disabled:opacity-50"
            >
              Remove
            </button>
          </div>
          <p className="mt-3 text-sm text-muted">
            {layers.length} of {MAX_LAYERS} maps. Plain stack is {(6 + layers.length * 40).toLocaleString("en-US")}{" "}
            bytes before gzip. The field and the generated bytes use every map.
          </p>

          <label className="mt-4 block text-sm">
            <span className="flex justify-between">
              Seed <span className="font-mono text-muted">{map.seed}</span>
            </span>
            <input
              className="mt-2 w-full accent-brass"
              type="range"
              min={1}
              max={999983}
              step={2}
              value={map.seed}
              onChange={(e) =>
                setLayers((prev) =>
                  prev.map((layer, i) =>
                    i === Math.min(active, prev.length - 1) ? { ...layer, seed: Number(e.target.value) } : layer,
                  ),
                )
              }
            />
          </label>

          <button
            type="button"
            onClick={seal}
            disabled={busy}
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-card bg-brass px-4 font-semibold text-brass-ink disabled:opacity-60"
          >
            <KeyRound className="size-4" aria-hidden="true" />
            {busy ? "Sealing…" : "Compress, encrypt, decrypt"}
          </button>
          {error && <p className="mt-3 text-sm text-fail">{error}</p>}
          {report && (
            <p className="mt-3 inline-flex items-center gap-2 text-sm text-ok">
              <ShieldCheck className="size-4" aria-hidden="true" />
              {report?.match
                ? `Decrypted stack matches. ${layers.length} maps, and the span ends match.`
                : "Restore failed the check."}
            </p>
          )}
        </div>

        <aside className="rounded-card border border-line bg-surface p-4 sm:p-5 lg:col-span-2">
          <h2 className="inline-flex items-center gap-2 text-lg font-semibold">
            <Box className="size-4 text-brass" aria-hidden="true" />
            What is stored
          </h2>
          <dl className="mt-3 space-y-3 text-sm">
            <Row k="Plain stack" v={report ? formatBytes(report.plain.length) : `${6 + layers.length * 40} B`} />
            <Row k="After gzip + AES-GCM" v={report ? formatBytes(packed) : "run the seal"} />
            <Row k="Left in the 2 MB heart" v={report ? formatBytes(HEART_BYTES - packed) : formatBytes(HEART_BYTES - (6 + layers.length * 40))} />
            <Row k="Recipe ratio at this step" v={report ? formatRatio(ratio) : "—"} />
          </dl>
          <p className="mt-4 text-sm text-muted">
            .kkrieger is 97,280 bytes. Its authors say a conventional store of that game would be about 200–300
            MB, because textures are a creation history, not pixels. This pack is that method. It does not
            contain a specific 200 GB game that was never baked into the recipe.
          </p>
          <p className="mt-2 text-xs text-muted">
            Source: jaromil/kkrieger-werkkzeug3 README, read 21 Dec 2026. The 97,280 byte figure and the 200–300
            MB conventional size are in that file. Passphrase is the open string galion-heart-open.
          </p>
        </aside>
      </section>

      <section className="mt-4 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Generate any package from the 200 GB span</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          The span is {SPAN_200GB.toLocaleString("en-US")} bytes from {layers.length} stacked{" "}
          {layers.length === 1 ? "map" : "maps"}. Nothing that large is allocated. Byte 0 is {firstByte}. The last
          byte is {lastByte}. Add a map and both change. A package is a window of those bytes, or voxel cells taken
          from them.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            <span className="text-muted">Offset</span>
            <input
              value={offsetText}
              onChange={(e) => setOffsetText(e.target.value)}
              inputMode="numeric"
              className="mt-1 min-h-11 w-full rounded-card border border-line bg-surface-2 px-3 font-mono"
            />
          </label>
          <label className="block text-sm">
            <span className="text-muted">{kind === "svox" ? "Cells, up to 4096" : "Bytes, up to 1 MB"}</span>
            <input
              value={countText}
              onChange={(e) => setCountText(e.target.value)}
              inputMode="numeric"
              className="mt-1 min-h-11 w-full rounded-card border border-line bg-surface-2 px-3 font-mono"
            />
          </label>
          <label className="block text-sm">
            <span className="text-muted">Package</span>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value === "svox" ? "svox" : "raw")}
              className="mt-1 min-h-11 w-full rounded-card border border-line bg-surface-2 px-3"
            >
              <option value="raw">Raw window</option>
              <option value="svox">SVOX cells</option>
            </select>
          </label>
        </div>
        <button
          type="button"
          onClick={generate}
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-card bg-brass px-4 font-semibold text-brass-ink"
        >
          Generate package
        </button>
        {genError ? <p className="mt-3 text-sm text-fail">{genError}</p> : null}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-line bg-surface px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-mono text-2xl">{value}</p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
      <dt className="text-muted">{k}</dt>
      <dd className="font-mono">{v}</dd>
    </div>
  );
}
