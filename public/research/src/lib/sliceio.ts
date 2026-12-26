import { HEX_RADIUS, hexByte, hexDisk } from "@/lib/hex4";

const MAGIC = [0x48, 0x58, 0x53, 0x4c];

/** One byte from each cell of the middle sheet, in disk order. */
export function slicePad(w: number): Uint8Array {
  const disk = hexDisk(HEX_RADIUS);
  const out = new Uint8Array(disk.length);
  disk.forEach((cell, i) => {
    out[i] = hexByte({ q: cell.q, r: cell.r, u: 0 }, w);
  });
  return out;
}

function copy(data: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(data.byteLength);
  out.set(data);
  return out;
}

async function gzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copy(data)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([copy(data)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export type SliceWrite = {
  file: Uint8Array;
  raw: number;
  zip: number;
  pad: number;
};

/**
 * Gzip the file, then XOR each compressed byte with the middle-sheet pad.
 * The pad is 169 bytes and repeats. The package holds the compressed file.
 */
export async function writeSlice(bytes: Uint8Array, w: number): Promise<SliceWrite> {
  const pad = slicePad(w);
  const zipped = await gzip(bytes);
  const body = new Uint8Array(zipped.length);
  for (let i = 0; i < zipped.length; i += 1) body[i] = zipped[i]! ^ pad[i % pad.length]!;
  const file = new Uint8Array(20 + body.length);
  const view = new DataView(file.buffer);
  file.set(MAGIC, 0);
  file[4] = 1;
  file[5] = HEX_RADIUS;
  view.setUint16(6, pad.length, true);
  view.setFloat32(8, w, true);
  view.setUint32(12, bytes.length, true);
  view.setUint32(16, zipped.length, true);
  file.set(body, 20);
  return { file, raw: bytes.length, zip: zipped.length, pad: pad.length };
}

/** Undo the slice XOR, then gunzip. The length must match the header. */
export async function readSlice(file: Uint8Array): Promise<Uint8Array> {
  if (file.length < 20 || file[0] !== 0x48 || file[1] !== 0x58 || file[2] !== 0x53 || file[3] !== 0x4c) {
    throw new Error("Not a hex slice package");
  }
  if (file[4] !== 1) throw new Error("Unknown slice version");
  if (file[5] !== HEX_RADIUS) throw new Error("Slice radius does not match this disk");
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const padLen = view.getUint16(6, true);
  const w = view.getFloat32(8, true);
  const raw = view.getUint32(12, true);
  const zipLen = view.getUint32(16, true);
  if (20 + zipLen > file.length) throw new Error("Slice package overruns the file");
  const pad = slicePad(w);
  if (pad.length !== padLen) throw new Error("Slice pad length does not match this disk");
  const zipped = new Uint8Array(zipLen);
  for (let i = 0; i < zipLen; i += 1) zipped[i] = file[20 + i]! ^ pad[i % pad.length]!;
  const bytes = await gunzip(zipped);
  if (bytes.length !== raw) throw new Error("Decompressed length does not match the header");
  return bytes;
}

/** Write then read a slice and check every restored byte. */
export async function proveSlice(
  bytes: Uint8Array,
  w: number,
): Promise<{ raw: number; zip: number; packageBytes: number; pad: number; match: boolean }> {
  const written = await writeSlice(bytes, w);
  const restored = await readSlice(written.file);
  let match = restored.length === bytes.length;
  if (match) {
    for (let i = 0; i < bytes.length; i += 1) {
      if (restored[i] !== bytes[i]) {
        match = false;
        break;
      }
    }
  }
  return {
    raw: written.raw,
    zip: written.zip,
    packageBytes: written.file.length,
    pad: written.pad,
    match,
  };
}
