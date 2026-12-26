export type Standing = "found" | "inferred" | "unknown" | "contested";

export type Evidence = "weak" | "moderate" | "strong";

export type Claim = {
  id: string;
  standing: Standing;
  title: string;
  body: string;
  evidence: Evidence | "none";
  source: string;
  saidBy: string;
  date: string;
  otherSide?: string;
};

export const CLAIMS: Claim[] = [
  {
    id: "ratio",
    standing: "found",
    title: "200 GB into 60 MB is about 3,413×",
    body: "200 × 1024 ÷ 60 = 3,413.3. That is the ratio of the two sizes named in this session. It is arithmetic, not a measured compress of a game.",
    evidence: "strong",
    source: "This session, 20 Dec 2026. The two sizes were stated here. No external paper.",
    saidBy: "This session",
    date: "2026-12-20",
  },
  {
    id: "ripout",
    standing: "found",
    title: "A real FitGirl repack: 8.1 GB to 5.9 GB",
    body: "RIPOUT v1.41:01 is listed as original 8.1 GB, repack 5.9 GB, lossless, files identical after install. About 1.4×.",
    evidence: "moderate",
    source: "fitgirl-repacks.site/ripout, page dated 07 Aug 2025, read 20 Dec 2026.",
    saidBy: "FitGirl Repacks",
    date: "2025-08-07",
  },
  {
    id: "outlier",
    standing: "found",
    title: "The best ratio cited in the sources read here is about 13×",
    body: "A short video transcript says Boomerang X went from 10.8 GB to 859 MB, about 92% smaller. That is one secondary telling. It is not 3,413×.",
    evidence: "weak",
    source: "YouTube short “How FitGirl Compress Games Size”, transcript retrieved 20 Dec 2026.",
    saidBy: "Video transcript",
    date: "2025-08-13",
  },
  {
    id: "heart",
    standing: "inferred",
    title: "The heart specified in this session is 2.00 MiB, RS(32,16)",
    body: "32 data packets and 16 parity packets, 64 KiB chunks, any 16 losses still rebuild the payload. Clean source was estimated near 5×, so about 10–13 MB exact. That estimate was not measured on a corpus in this session.",
    evidence: "weak",
    source: "Design stated in this chat. Not a published spec.",
    saidBy: "This session",
    date: "2026-12-20",
  },
  {
    id: "bound",
    standing: "contested",
    title: "Can 60 MB restore a specific 200 GB tree?",
    body: "One side: layered noise maps, a healthy core, and a restorer can keep expanding until the install is gigabytes, including 200 GB from a 60 MB package.",
    otherSide:
      "Other side: 60 MB can determine about 60 MB of independent information. Extra bytes appear only when the restorer creates them from a seed. That output is not a specific game that was never stored.",
    evidence: "weak",
    source: "Both sides are positions in this chat. Neither side was tested on a 200 GB corpus here.",
    saidBy: "This session",
    date: "2026-12-20",
  },
  {
    id: "codec",
    standing: "unknown",
    title: "No measured codec here turns arbitrary game assets 3,413× and restores them",
    body: "This session did not run LZMA, zstd, or a custom noise map on a 200 GB title. The result of that run is unknown. A number is not filled in.",
    evidence: "none",
    source: "No source. Unsourced — needs a run.",
    saidBy: "—",
    date: "2026-12-20",
  },
];
