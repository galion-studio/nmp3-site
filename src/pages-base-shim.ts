/**
 * GitHub Pages base-path shim (Pages build only).
 *
 * The NMP3 app references public files and plain anchors with root-relative
 * paths such as "/heart-file.bin", "/space.wasm", "/research/files.json",
 * "/notes/...", "/open" and "/nmp3-word.png". On GitHub Pages the site lives
 * under "/nmp3-site/", so those paths are prefixed here at runtime without
 * touching any route, component or drawing.
 */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function rebase(value: string): string {
  if (!BASE) return value;
  if (!value.startsWith("/") || value.startsWith("//")) return value;
  if (value === BASE || value.startsWith(BASE + "/")) return value;
  return BASE + value;
}

export function installPagesBaseShim(): void {
  if (!BASE || typeof window === "undefined") return;
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === "string") {
      return originalFetch(rebase(input), init);
    }
    if (input instanceof URL) {
      if (input.origin === window.location.origin) {
        const next = rebase(input.pathname);
        if (next !== input.pathname) {
          const url = new URL(input.href);
          url.pathname = next;
          return originalFetch(url, init);
        }
      }
      return originalFetch(input, init);
    }
    if (input instanceof Request) {
      const url = new URL(input.url);
      if (url.origin === window.location.origin) {
        const next = rebase(url.pathname);
        if (next !== url.pathname) {
          url.pathname = next;
          return originalFetch(new Request(url.href, input), init);
        }
      }
    }
    return originalFetch(input, init);
  };

  const ATTRS = ["href", "src"] as const;

  const fixElement = (el: Element) => {
    for (const attr of ATTRS) {
      const value = el.getAttribute(attr);
      if (value === null) continue;
      const next = rebase(value);
      if (next !== value) el.setAttribute(attr, next);
    }
  };

  const fixTree = (node: Node) => {
    if (!(node instanceof Element)) return;
    fixElement(node);
    node.querySelectorAll("[href], [src]").forEach(fixElement);
  };

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes" && record.target instanceof Element) {
        fixElement(record.target);
      } else {
        record.addedNodes.forEach(fixTree);
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [...ATTRS],
  });

  fixTree(document.documentElement);
}
