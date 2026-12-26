export type FileTag = "exact" | "residual" | "generated";

export type RestoredFile = {
  path: string;
  tag: FileTag;
  bytes: number;
  sha256: string;
};

export type RestoreReport = {
  heartBytes: number;
  storedBytes: number;
  expandedBytes: number;
  files: RestoredFile[];
  heartSha: string;
  roundTripOk: boolean;
  ms: number;
};

const EXACT = `fn step(x: u32) -> u32 {
    let mut a = x;
    let mut i = 0u32;
    while i < 32 {
        a = a.wrapping_mul(33).wrapping_add(i);
        i += 1;
    }
    a
}
`;

function copyBytes(data: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  return copy;
}

async function sha256(data: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", copyBytes(data));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function gzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copyBytes(data)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copyBytes(data)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function xorshift(seed: number) {
  let x = seed || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return x >>> 0;
  };
}

function generatedBody(index: number, seed: number): string {
  const next = xorshift(seed + index * 997);
  const lines = [`# generated file ${index}`, `# seed ${seed}`, "fn fill(buf: &mut [u32]) {"];
  for (let i = 0; i < 40; i++) {
    lines.push(`    buf[${i}] = ${next()};`);
  }
  lines.push("}");
  return lines.join("\n");
}

export async function restoreHeart(generatedCount: number): Promise<RestoreReport> {
  const t0 = performance.now();
  const encoder = new TextEncoder();
  const exact = encoder.encode(EXACT);
  const residual = new Uint8Array([0x42, 0x4c, 0x4b, 0x43, generatedCount & 255, (generatedCount >> 8) & 255]);
  const stored = new Uint8Array(exact.length + residual.length);
  stored.set(exact, 0);
  stored.set(residual, exact.length);

  const heart = await gzip(stored);
  const back = await gunzip(heart);
  const roundTripOk = back.length === stored.length && back.every((b, i) => b === stored[i]);

  const files: RestoredFile[] = [
    {
      path: "sector0/step.rs",
      tag: "exact",
      bytes: exact.length,
      sha256: await sha256(exact),
    },
    {
      path: "sector1/residual.bin",
      tag: "residual",
      bytes: residual.length,
      sha256: await sha256(residual),
    },
  ];

  let expanded = exact.length + residual.length;
  const seed = 0x434b4c42;
  for (let i = 0; i < generatedCount; i++) {
    const text = encoder.encode(generatedBody(i, seed));
    expanded += text.length;
    files.push({
      path: `sector2/gen_${String(i).padStart(3, "0")}.rs`,
      tag: "generated",
      bytes: text.length,
      sha256: await sha256(text),
    });
  }

  return {
    heartBytes: heart.length,
    storedBytes: stored.length,
    expandedBytes: expanded,
    files,
    heartSha: await sha256(heart),
    roundTripOk,
    ms: Math.round(performance.now() - t0),
  };
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}
