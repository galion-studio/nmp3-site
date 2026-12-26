# Rust plan

Date: 2026-12-22. Two crates already exist. This plan says which one owns the field, and which one stays the chain tool.

| Crate | Path | Owns |
|---|---|---|
| `space-sim` | [chain/sim](/workspace/chain/sim) | Lattice, noise, pixels, wasm exports |
| `heart-chain` | [chain](/workspace/chain) | Pack, Reed-Solomon, shard tree, regtest I/O |

Do not merge them. The simulator must build for `wasm32-unknown-unknown` without the chain crates. The chain tool links assembly that the browser cannot run.

## space-sim

Today [chain/sim/src/lib.rs](/workspace/chain/sim/src/lib.rs) builds three panels (`SIM1`) from `noise4` and the assembly plane, fold, project, and Lambert shade. [chain/sim/src/hyper.rs](/workspace/chain/sim/src/hyper.rs) builds the duoprism frame (`HYP1`).

Add one function, not a new renderer:

```
field_sample(q: i32, r: i32, u: i32, w: f64) -> [f64; 4]
  h  = noise4(q as f64 * 0.5, r as f64 * 0.5, u as f64 * 0.5, w * 0.5, 0x4b4b5233)
  xy = plane(q as f64, r as f64)
  (sheet, folded) = lift(u as f64, h, w)
  [xy.0, xy.1, folded, h]
```

`plane` and `lift` go through assembly on x86 and through the same expressions on wasm. `noise4` stays in Rust in both places. The five samples already locked in `noise_matches_the_page` stay the test vectors. New samples are not required for the hash. One new test checks `field_sample(0, 0, 0, 0)`:

- `h` equals the existing `0.5654138604` sample
- `x` and `y` are `0`
- at `w = 0`, the folded sheet equals `u · 2.4`, which is `0` for `u = 0`

Wasm export, next to `render_len` / `hyper_len`:

```
field_len(w: f64) -> i32
field_ptr() -> *const u8
```

Frame `FLD1`:

```
magic FLD1            4
w                     f64
count                 u32          111
then count records of 4 × f64     q is not stored; the order is latticeNodes()
```

Record layout per cell, little-endian: `x, y, folded_z, h`. The front page can draw that buffer with one path per cell. It should not reimplement the axial map.

111 × 32 bytes plus a 16-byte head is 3,568 bytes. That is a frame, not a stored map. Do not write it into the heart package.

`opt-level = "s"`, LTO, `panic = "abort"` stay. The wasm file is 63 KB today. A field export that only calls functions already in the crate should not add another renderer.

## heart-chain

No new cipher. No new shard size. The tool already:

- gzip-compresses a payload
- splits it into `k=4` data shards and `m=4` parity shards
- hashes the shard tree
- recovers when the data shards are deleted

The field work does not change that. The only chain-side addition, and only when version 3 of `HRTP` is written by the page, is a reader note in the tool’s README section of this file:

- A heart package is not a shard set.
- If a package is later split for regtest, the chunk size is 397,333 bytes of witness script payload, because that is the size this node accepted.
- Recovery order is shards, then SHA-256, then the page’s AES-GCM and gzip. The chain tool does not hold the passphrase and should not grow an AES implementation to match WebCrypto.

## Decompression, owned by layer

| Bytes | Who expands them | Exact? |
|---|---|---|
| Shard files | `heart-chain recover` | Yes, if ≥ 4 shards remain |
| AES-GCM body | the page, `unpackMap` | Yes, or it throws |
| Gzip member | `DecompressionStream` after decrypt | Yes |
| 40-byte map record | `decodeMap` | Yes |
| Hex cell on screen | `field_sample` | Computed, not stored |
| XOR prefix | page, same noise, same length | Yes for the stored prefix only |

Rust does not decompress “the 4D field” from a small seed into an arbitrary file. `field_sample` is a function. Calling it more times produces more samples of the same function. Those samples are not the contents of a file that was never XOR’d in.

## Order

1. Add `sim_lift` and the Rust `lift`, with the test in the assembly plan.
2. Add `field_sample` and the `FLD1` export. Rebuild `public/space.wasm`.
3. Point `NoiseWorld` at that buffer, or, if the wasm fetch fails, at `hexValue` plus `foldValue` in TypeScript. Both paths use the same formulas. The TypeScript path is the fallback, not a second design.
4. Do not touch `heart-chain` until a version-3 package is actually produced.

The center sample check is the Rust test field_sample_center_is_the_origin. FLD1 is 16 bytes plus 32 bytes a cell. It is computed, not a stored file.
The ladder check is the Rust test ladder_holds_the_counts_and_the_pitch. LAD1 is 44 bytes plus 32 bytes a record. 1184 records are 37932 bytes. It is an address, not a stored file.
