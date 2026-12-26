import { Link } from "@tanstack/react-router";
import { ViewSwitch } from "@/components/ViewSwitch";
import { mathClaims } from "@/lib/mathproof";
import { LandingGraphic } from "@/components/LandingGraphic";
import { LandingFacts } from "@/components/LandingFacts";
import { CollectionMark } from "@/components/CollectionMark";
import { SliceMark } from "@/components/SliceMark";
import { SheetMark } from "@/components/SheetMark";
import { SectorMark } from "@/components/SectorMark";
import { ChunkMark } from "@/components/ChunkMark";
import { WitnessMark } from "@/components/WitnessMark";
import { ParityMark } from "@/components/ParityMark";
import { SectorMapMark } from "@/components/SectorMapMark";
import { LayoutMark } from "@/components/LayoutMark";
import { TxMark } from "@/components/TxMark";
import { HeaderMark } from "@/components/HeaderMark";
import { MixMark } from "@/components/MixMark";
import { SplitMark } from "@/components/SplitMark";
import { LastMark } from "@/components/LastMark";
import { COLLECTIONS } from "@/lib/landing-collections";

const CLAIMS = mathClaims();
const HELD = CLAIMS.filter((claim) => claim.ok).length;

export function Landing() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl overflow-x-clip px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xl tracking-normal text-brass">NMP3</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
          Open research for all humanity
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          A full open research project, to benefit all humanity, so we can build and explore the
          universe.
        </p>
      </header>
      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
          <LandingGraphic />
        </div>
        <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
          <h2 className="text-lg font-semibold">What this is</h2>
          <p className="mt-3 text-sm text-muted">
            NMP3 is one hex cell used as an address, and a package inside 2,097,152 bytes.
          </p>
          <p className="mt-3 text-sm text-muted">
            The cell is the chain u = −1, 0, 1. The step is +1. The drawing pitch is 23.
          </p>
          <p className="mt-3 text-sm text-muted">
            The reasoning is on{" "}
            <Link to="/docs" className="font-semibold text-brass">
              Docs
            </Link>
            . The counts are on{" "}
            <Link to="/math" className="font-semibold text-brass">
              Math
            </Link>
            . The block is on{" "}
            <Link to="/field" className="font-semibold text-brass">
              Field
            </Link>
            .
          </p>
        </div>
      </section>
      <section className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Counts</h2>
        <div className="mt-4">
          <LandingFacts held={HELD} total={CLAIMS.length} />
        </div>
      </section>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Parts</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Slice</h3>
            <SliceMark />
            <p className="mt-2 text-sm text-muted">The radius-7 disk. 169 cells. u = 0.</p>
          </article>
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Sheet</h3>
            <SheetMark />
            <p className="mt-2 text-sm text-muted">The same cell at u = −1, 0, 1. 507 cells.</p>
          </article>
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Sectors</h3>
            <SectorMark />
            <p className="mt-2 text-sm text-muted">Three sectors. Chunk n belongs to sector n mod 3.</p>
          </article>
        </div>
      </section>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Room</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Chunks</h3>
            <ChunkMark />
            <p className="mt-2 text-sm text-muted">
              The package is 2,097,152 bytes. Each chunk is 65,536 bytes. That is 32 chunks.
            </p>
          </article>
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Witness</h3>
            <WitnessMark />
            <p className="mt-2 text-sm text-muted">397,333 bytes were accepted at weight 400,000.</p>
          </article>
        </div>
      </section>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Recovery</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Parity</h3>
            <ParityMark />
            <p className="mt-2 text-sm text-muted">
              PAR1 is the XOR of the chunk bytes. PAR2 weights each chunk in GF(2^8). One missing
              chunk rebuilds from PAR1. Two missing chunks rebuild from PAR1 and PAR2.
            </p>
          </article>
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Sectors</h3>
            <SectorMapMark />
            <p className="mt-2 text-sm text-muted">
              Chunk n uses sector n mod 3. Sector 0 is u = 0. Sector 1 is u = −1. Sector 2 is u =
              1.
            </p>
          </article>
        </div>
      </section>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Layout</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">File</h3>
            <LayoutMark />
            <p className="mt-2 text-sm text-muted">
              The file is an 84-byte header, an 8-byte record for each chunk, the gzip body, then PAR1
              and PAR2.
            </p>
          </article>
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Transactions</h3>
            <TxMark />
            <p className="mt-2 text-sm text-muted">
              A witness payload is 397,333 bytes. A package of 2,097,152 bytes takes 6 transactions.
            </p>
          </article>
        </div>
      </section>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Header</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Fields</h3>
            <HeaderMark />
            <p className="mt-2 text-sm text-muted">
              The header is 84 bytes. Bytes 0–3 are NMPK. Bytes 20–51 and 52–83 are the two SHA-256
              values.
            </p>
          </article>
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Mix</h3>
            <MixMark />
            <p className="mt-2 text-sm text-muted">
              Each stored byte is the gzip byte mixed with pad byte i mod 169. PAR2 weights chunk c
              by 2^c in GF(2^8), polynomial 0x11d.
            </p>
          </article>
        </div>
      </section>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Split</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Payloads</h3>
            <SplitMark />
            <p className="mt-2 text-sm text-muted">
              A package of 2,097,152 bytes splits into 5 payloads of 397,333 bytes and a last
              payload of 110,487 bytes.
            </p>
          </article>
          <article className="rounded-card border border-line bg-surface p-4">
            <h3 className="text-lg font-semibold">Last piece</h3>
            <LastMark />
            <p className="mt-2 text-sm text-muted">
              Five payloads hold 1,986,665 bytes. The sixth holds the remaining 110,487 bytes.
            </p>
          </article>
        </div>
      </section>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Collections</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {COLLECTIONS.map((item) => (
            <article
              key={item.title}
              className="rounded-card border border-line bg-surface p-4 sm:p-5"
            >
              <h3 className="text-lg font-semibold">{item.title}</h3>
              <CollectionMark kind={item.kind} />
              <p className="mt-2 text-sm text-muted">{item.line}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                {item.links.map((link) =>
                  link.to ? (
                    <Link key={link.label} to={link.to} className="font-semibold text-brass">
                      {link.label}
                    </Link>
                  ) : (
                    <a key={link.label} href={link.href} className="font-semibold text-brass">
                      {link.label}
                    </a>
                  ),
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
