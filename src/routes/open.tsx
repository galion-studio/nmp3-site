import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";

export const Route = createFileRoute("/open")({ component: OpenPage });

type Row = { path: string; href: string; bytes: number };

type Manifest = {
  title: string;
  description: string;
  license: string;
  copyright: string;
  archive: string;
  archiveBytes: number;
  files: Row[];
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function firstSegment(path: string): string {
  const slash = path.indexOf("/");
  return slash === -1 ? path : path.slice(0, slash);
}

function groupByFolder(files: Row[]): { name: string; files: Row[] }[] {
  const groups: { name: string; files: Row[] }[] = [];
  const index = new Map<string, number>();
  for (const file of files) {
    const name = firstSegment(file.path);
    const found = index.get(name);
    if (found === undefined) {
      index.set(name, groups.length);
      groups.push({ name, files: [file] });
    } else {
      groups[found].files.push(file);
    }
  }
  return groups;
}

function OpenPage() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let stop = false;
    fetch("/research/files.json")
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<Manifest>;
      })
      .then((data) => {
        if (!stop) setManifest(data);
      })
      .catch((err: Error) => {
        if (!stop) setError(err.message);
      });
    return () => {
      stop = true;
    };
  }, []);

  const visibleFiles = manifest
    ? query === ""
      ? manifest.files
      : manifest.files.filter((file) => file.path.toLowerCase().includes(query.toLowerCase()))
    : [];

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <img src="/nmp3-word.png" alt="NMP3" className="mt-5 h-8 w-auto sm:h-10" />
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Open research for all humanity</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          A full open research project, to benefit all humanity, so we can build and explore the universe.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The notes, the assembly, the Rust, and the package writer are in the archive. The lattice is the address. A file is stored only when the gzip fits in 2 MiB. The block stays on Field.
        </p>
      </header>
      <section className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-semibold">License</h2>
        <p className="mt-2 text-sm text-muted">
          MIT. Copyright (c) 2026 Galion Labs. Anyone may copy it, change it, and share it. The license notice stays with the copy.
        </p>
        <p className="mt-3">
          <a href="/LICENSE" className="font-semibold text-brass">
            LICENSE
          </a>
        </p>
        {manifest ? (
          <p className="mt-4">
            <a href={manifest.archive} className="font-semibold text-brass">
              Download the research ({formatBytes(manifest.archiveBytes)}, {manifest.files.length} files)
            </a>
          </p>
        ) : null}
        {error ? <p className="mt-3 text-sm text-fail">{error}</p> : null}
      </section>
      <label className="mt-6 block text-sm text-fg">
        Find a file
        <span className="mt-2 flex items-center gap-3">
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-w-0 flex-1 rounded-card border border-line bg-surface px-3 py-2 font-mono text-fg"
          />
          {manifest ? (
            <span className="shrink-0 font-mono text-muted">
              {visibleFiles.length} {visibleFiles.length === 1 ? "match" : "matches"}
            </span>
          ) : null}
        </span>
      </label>
      <section className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Folder summary</h2>
        {!manifest && !error ? <p className="mt-2 text-sm text-muted">Loading.</p> : null}
        {manifest ? (
          <ul className="mt-3 grid gap-4">
            {groupByFolder(visibleFiles).map((group) => (
              <li key={group.name} className="border-b border-line pb-4 last:border-b-0 last:pb-0">
                <p className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-mono text-brass">{group.name}</span>
                  <span className="shrink-0 font-mono text-muted">
                    {group.files.length} {group.files.length === 1 ? "file" : "files"}
                  </span>
                </p>
                <ul className="mt-2 grid gap-2">
                  {group.files.map((file) => (
                    <li key={file.path} className="flex items-baseline justify-between gap-3 text-sm">
                      <a href={file.href} className="font-mono text-brass break-all">
                        {file.path}
                      </a>
                      <span className="shrink-0 font-mono text-muted">{formatBytes(file.bytes)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      <section className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Every file</h2>
        {!manifest && !error ? <p className="mt-2 text-sm text-muted">Loading.</p> : null}
        {manifest ? (
          <ul className="mt-3 grid gap-2">
            {visibleFiles.map((file) => (
              <li key={file.path} className="flex items-baseline justify-between gap-3 border-b border-line pb-2 text-sm last:border-b-0 last:pb-0">
                <a href={file.href} className="font-mono text-brass break-all">
                  {file.path}
                </a>
                <span className="shrink-0 font-mono text-muted">{formatBytes(file.bytes)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </main>
  );
}
