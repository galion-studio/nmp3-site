import { Link } from "@tanstack/react-router";
import { ViewSwitch } from "@/components/ViewSwitch";
import witness from "../content/notes/00-witness.md?raw";
import lattice from "../content/notes/01-lattice.md?raw";
import packaged from "../content/notes/02-package.md?raw";
import question from "../content/notes/03-the-question.md?raw";
import ladder from "../content/notes/04-the-ladder.md?raw";
import bytes from "../content/notes/05-the-bytes.md?raw";
import identities from "../content/notes/06-identities.md?raw";
import machine from "../content/notes/07-machine.md?raw";
import walk from "../content/notes/08-walk.md?raw";
import rest from "../content/notes/09-the-rest.md?raw";
import memory from "../content/notes/10-memory.md?raw";
import openNote from "../content/notes/11-open.md?raw";
import { mathClaims } from "@/lib/mathproof";

const NOTES = [witness, question, ladder, lattice, packaged, bytes, identities, machine, walk, rest, memory, openNote];

const CLAIMS = mathClaims();
const HELD = CLAIMS.filter((claim) => claim.ok).length;

const MAP = [
  { to: "/", label: "Landing", line: "This page. The research from the first question, then the map of every page." },
  { to: "/open", label: "Open", line: "Every file. MIT. The archive is public." },
  { to: "/field", label: "Field", line: "The block. One cell, the slice at u = 0, the sheet at u = −1, 0, 1." },
  { to: "/hex", label: "Hex", line: "The hex and its 2D slice." },
  { to: "/one", label: "One", line: "The hexagon." },
  { to: "/solid", label: "Solid", line: "The 3D hexagon." },
  { to: "/hyper", label: "Hyper", line: "The 2D perspective." },
  { to: "/space", label: "Space", line: "2D, 3D, and 4D of the same field." },
  { to: "/live", label: "Live", line: "The 2D map of the 4D field." },
  { to: "/volume", label: "Volume", line: "Read and write one cell. Empty cells are not stored." },
  { to: "/pack", label: "Pack", line: "The 4D pack. A file is stored only when the gzip fits in 2 MiB." },
  { to: "/chain", label: "Chain", line: "Byte match from parity. One or two missing pieces can be rebuilt. A third cannot." },
  { to: "/bench", label: "Bench", line: "Timings of the same checks." },
  { to: "/release", label: "Release", line: "What is shipped." },
  { to: "/poc", label: "Proofs", line: "The identities, stated with the pictures." },
  { to: "/math", label: "Math", line: "The same identities, as the formula list." },
] as const;

const FILES = [
  { href: "/notes/00-witness.md", label: "00-witness.md" },
  { href: "/notes/03-the-question.md", label: "03-the-question.md" },
  { href: "/notes/04-the-ladder.md", label: "04-the-ladder.md" },
  { href: "/notes/01-lattice.md", label: "01-lattice.md" },
  { href: "/notes/02-package.md", label: "02-package.md" },
  { href: "/notes/05-the-bytes.md", label: "05-the-bytes.md" },
  { href: "/notes/06-identities.md", label: "06-identities.md" },
  { href: "/notes/07-machine.md", label: "07-machine.md" },
  { href: "/notes/08-walk.md", label: "08-walk.md" },
  { href: "/notes/09-the-rest.md", label: "09-the-rest.md" },
  { href: "/notes/10-memory.md", label: "10-memory.md" },
  { href: "/notes/11-open.md", label: "11-open.md" },
  { href: "/HANDOVER.md", label: "HANDOVER.md" },
] as const;

type NoteBlock =
  | { kind: "h2"; text: string }
  | { kind: "h3"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "p"; text: string };

function splitNote(source: string): NoteBlock[] {
  const blocks: NoteBlock[] = [];
  let items: string[] | null = null;

  const flushList = () => {
    if (items && items.length > 0) blocks.push({ kind: "ul", items });
    items = null;
  };

  for (const line of source.split(/\r?\n/)) {
    if (line.trim() === "") {
      flushList();
      continue;
    }
    if (line.startsWith("## ")) {
      flushList();
      blocks.push({ kind: "h3", text: line.slice(3).trim() });
      continue;
    }
    if (line.startsWith("# ")) {
      flushList();
      blocks.push({ kind: "h2", text: line.slice(2).trim() });
      continue;
    }
    if (line.startsWith("- ")) {
      items ??= [];
      items.push(line.slice(2).trim());
      continue;
    }
    flushList();
    blocks.push({ kind: "p", text: line.trim() });
  }

  flushList();
  return blocks;
}

function NoteBlockView({ block, first }: { block: NoteBlock; first: boolean }) {
  const space = first ? "" : "mt-3 ";
  if (block.kind === "h2") {
    return <h2 className={`${space}text-lg font-semibold`}>{block.text}</h2>;
  }
  if (block.kind === "h3") {
    return <h3 className={`${space}text-base font-semibold`}>{block.text}</h3>;
  }
  if (block.kind === "ul") {
    return (
      <ul className={`${space}grid gap-1 text-sm text-muted`}>
        {block.items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    );
  }
  return <p className={`${space}text-sm text-muted`}>{block.text}</p>;
}

export function Landing() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">NMP3</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Open research for all humanity</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          A full open research project, to benefit all humanity, so we can build and explore the universe.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The <Link to="/open" className="font-semibold text-brass">Open page</Link> lists every file in the archive. The download states the size. 17 image files could not be copied.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          This is the first page. The notes are the research from the first question: the witness, what was not built, the ladder from one cell to a chunk, and the three byte buffers. The block, the slice, and u = −1, 0, 1 are on Field.
        </p>
        <p className="mt-2 text-sm text-muted">{HELD} of {CLAIMS.length} checks hold. The list is on Math. This page does not add a check.</p>
      </header>
      <section className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-semibold">On this page</h2>
        <ul className="mt-2 grid gap-2 text-sm">
          <li>
            <a href="#note-0" className="font-semibold text-brass">
              Point 0
            </a>
          </li>
          <li>
            <a href="#note-1" className="font-semibold text-brass">
              The question
            </a>
          </li>
          <li>
            <a href="#note-2" className="font-semibold text-brass">
              The ladder
            </a>
          </li>
          <li>
            <a href="#note-3" className="font-semibold text-brass">
              The block
            </a>
          </li>
          <li>
            <a href="#note-4" className="font-semibold text-brass">
              The package
            </a>
          </li>
          <li>
            <a href="#note-5" className="font-semibold text-brass">
              The bytes
            </a>
          </li>
          <li>
            <a href="#note-6" className="font-semibold text-brass">
              The identities
            </a>
          </li>
          <li>
            <a href="#note-7" className="font-semibold text-brass">
              The machine
            </a>
          </li>
          <li>
            <a href="#note-8" className="font-semibold text-brass">
              How to read
            </a>
          </li>
          <li>
            <a href="#note-9" className="font-semibold text-brass">The other checks</a>
          </li>
          <li>
            <a href="#note-10" className="font-semibold text-brass">Rust memory</a>
          </li>
          <li>
            <a href="#note-11" className="font-semibold text-brass">Open</a>
          </li>
        </ul>
      </section>
      <section className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Map</h2>
        <ul className="mt-3 grid gap-3">
          {MAP.map((item) => (
            <li key={item.to} className="border-b border-line pb-3 last:border-b-0 last:pb-0">
              <Link to={item.to} className="font-semibold text-brass">
                {item.label}
              </Link>
              <p className="mt-1 text-sm text-muted">{item.line}</p>
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-base font-semibold">Note files</h3>
        <ul className="mt-2 grid gap-2 text-sm">
          {FILES.map((file) => (
            <li key={file.href}>
              <a href={file.href} className="font-mono text-brass">
                {file.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
      {NOTES.map((source, index) => (
        <article key={index} id={`note-${index}`} className="mt-6 scroll-mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
          {splitNote(source).map((block, blockIndex) => (
            <NoteBlockView key={blockIndex} block={block} first={blockIndex === 0} />
          ))}
        </article>
      ))}
    </main>
  );
}
