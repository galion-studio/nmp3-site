export type LandingLink = { label: string; to?: string; href?: string };

export type CollectionKind = "cell" | "ladder" | "package" | "record";

export type LandingCollection = {
  title: string;
  line: string;
  kind: CollectionKind;
  links: LandingLink[];
};

export const COLLECTIONS: LandingCollection[] = [
  {
    title: "The cell",
    kind: "cell",
    line: "One hex cell. The chain is u = −1, 0, 1. The step is +1.",
    links: [
      { label: "Field", to: "/field" },
      { label: "One", to: "/one" },
      { label: "Cell map", href: "/notes/14-cellmap.md" },
      { label: "Hex", to: "/hex" },
      { label: "Live", to: "/live" },
    ],
  },
  {
    title: "The ladder",
    kind: "ladder",
    line: "The address of the drawings. 1,184 records. 37,932 bytes. The drawing pitch is 23.",
    links: [
      { label: "Chain", to: "/chain" },
      { label: "Ladder", href: "/notes/04-the-ladder.md" },
      { label: "Bytes", href: "/notes/15-ladder.md" },
    ],
  },
  {
    title: "The package",
    kind: "package",
    line: "The gzip, the chunks, and the parity, inside 2,097,152 bytes. The witness room is 397,333 bytes.",
    links: [
      { label: "Pack", to: "/pack" },
      { label: "Witness", href: "/notes/00-witness.md" },
      { label: "Package", href: "/notes/02-package.md" },
      { label: "Room", href: "/notes/16-room.md" },
      { label: "Recovery", href: "/notes/17-recovery.md" },
      { label: "Sectors", href: "/notes/18-sectors.md" },
      { label: "Layout", href: "/notes/19-layout.md" },
      { label: "Header", href: "/notes/20-header.md" },
      { label: "Split", href: "/notes/21-split.md" },
    ],
  },
  {
    title: "The record",
    kind: "record",
    line: "TypeScript states the counts. Rust measures the buffers. C++ reads the same assembly chain.",
    links: [
      { label: "Docs", to: "/docs" },
      { label: "Math", to: "/math" },
      { label: "Open", to: "/open" },
      { label: "Bench", to: "/bench" },
      { label: "Release", to: "/release" },
    ],
  },
];
