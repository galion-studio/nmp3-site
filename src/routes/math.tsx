import { createFileRoute, Link } from "@tanstack/react-router";
import { ViewSwitch } from "@/components/ViewSwitch";
import { mathClaims } from "@/lib/mathproof";

export const Route = createFileRoute("/math")({ component: MathPage });

const CLAIMS = mathClaims();
const PASSED = CLAIMS.filter((claim) => claim.ok).length;

function MathPage() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="border-b border-line pb-4">
        <ViewSwitch />
        <p className="mt-4 font-mono text-xs tracking-widest text-brass">BEFORE THE PICTURES</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Math proofs</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          The ladder is 44 bytes plus 32 bytes a record. 1184 records are 37932 bytes. It is an address, not a stored file.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          A package of 2,097,152 bytes takes 6 witness transactions.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          These are the identities the drawings use. {PASSED} of {CLAIMS.length} check out against the formulas.
          A rewrite of the math has to keep every one of them.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          These checks are part of the public archive on{" "}
          <Link to="/open" className="font-semibold text-brass">
            Open
          </Link>
          . The license is MIT.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          The last payload of a full package is 110,487 bytes.
        </p>
      </header>
      <ol className="mt-4 grid gap-3">
        {CLAIMS.map((claim, index) => (
          <li key={claim.title} className="rounded-card border border-line bg-surface px-4 py-3">
            <h2 className="text-lg font-semibold">
              {index + 1}. {claim.title}
            </h2>
            <ol className="mt-2 grid gap-1 text-sm text-muted">
              {claim.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className={"mt-3 font-mono text-sm " + (claim.ok ? "text-ok" : "text-fail")}>
              {claim.ok ? "Holds" : "Fails"}. {claim.got}. Expected {claim.expect}.
            </p>
          </li>
        ))}
      </ol>
    </main>
  );
}
