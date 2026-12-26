import { createFileRoute } from "@tanstack/react-router";
import { ViewSwitch } from "@/components/ViewSwitch";
import languages from "../content/docs/languages.md?raw";

export const Route = createFileRoute("/docs")({ component: DocsPage });

function DocsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="border-b border-line pb-4">
        <ViewSwitch />
        <p className="mt-4 font-mono text-xs tracking-widest text-brass">DOCS</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">What this is</h1>
      </header>
      <article className="mt-4 rounded-card border border-line bg-surface p-4 sm:p-5">
        <pre className="whitespace-pre-wrap font-sans text-sm text-muted">{languages.trim()}</pre>
      </article>
      <p className="mt-3 text-sm">
        <a href="/docs/languages.md" className="font-mono text-brass">
          docs/languages.md
        </a>
      </p>
    </main>
  );
}
