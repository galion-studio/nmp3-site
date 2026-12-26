import { CHUNK, SECTORS, chunkSector, sectorHeight } from "@/lib/catalog";

export function ChunkRow() {
  return (
    <section className="mt-4 rounded-card border border-line bg-surface p-4">
      <h2 className="text-lg font-semibold">Chunk</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        One chunk is {CHUNK.toLocaleString("en-US")} bytes of the gzip body. Chunk n uses sector n mod {SECTORS}. These tiles are the assignment, not a stored file, and a chunk is not a sheet.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => {
          const sector = chunkSector(i);
          const u = sectorHeight(sector);
          return (
            <p key={i} className="rounded-card border border-line bg-surface-2 px-3 py-3 font-mono text-sm">
              chunk {i}
              <span className="mt-1 block text-muted">
                sector {sector} · u {u} · {CHUNK.toLocaleString("en-US")} B
              </span>
            </p>
          );
        })}
      </div>
    </section>
  );
}
