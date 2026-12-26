import { Link } from "@tanstack/react-router";

const item =
  "inline-flex min-h-11 min-w-24 items-center justify-center rounded-card border px-4 text-sm font-semibold";

export function ViewSwitch() {
  return (
    <nav aria-label="View" className="flex flex-wrap gap-2">
      <Link
        to="/"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Landing
      </Link>
      <Link
        to="/open"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Open
      </Link>
      <Link
        to="/field"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Field
      </Link>
      <Link
        to="/origin"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Origin
      </Link>
      <Link
        to="/chain"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Chain
      </Link>
      <Link
        to="/hex"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Hex
      </Link>
      <Link
        to="/one"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        One
      </Link>
      <Link
        to="/solid"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Solid
      </Link>
      <Link
        to="/hyper"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Hyper
      </Link>
      <Link
        to="/space"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Space
      </Link>
      <Link
        to="/volume"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Volume
      </Link>
      <Link
        to="/pack"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Pack
      </Link>
      <Link
        to="/live"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Live
      </Link>
      <Link
        to="/bench"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Bench
      </Link>
      <Link
        to="/release"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Release
      </Link>
      <Link
        to="/poc"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Proofs
      </Link>
      <Link
        to="/math"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Math
      </Link>
      <Link
        to="/docs"
        activeOptions={{ exact: true }}
        activeProps={{ className: "border-brass bg-brass text-brass-ink" }}
        inactiveProps={{ className: "border-line bg-surface-2 text-fg" }}
        className={item}
      >
        Docs
      </Link>
    </nav>
  );
}
