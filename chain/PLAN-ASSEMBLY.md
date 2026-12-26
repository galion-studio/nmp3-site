# Assembly plan

Date: 2026-12-22. x86-64 System V. Floats in `xmm0`–`xmm7`. The first pointer is `rdi`. `rbx` is callee-saved. `rsp` is 16-byte aligned before each `call`.

The browser never runs these files. `cargo` builds them into the native `space-sim` library. Wasm uses the Rust copies of the same formulas. A change here is wrong unless the Rust test still matches the formula to `1e-12`.

## Files that exist

| File | Symbols | Job |
|---|---|---|
| [chain/sim/space.s](/workspace/chain/sim/space.s) | `sim_plane`, `sim_fold`, `sim_project`, `sim_lambert` | Axial plane, time fold, yaw projection, light |
| [chain/sim/hyper.s](/workspace/chain/sim/hyper.s) | `sim_spin`, `sim_divide` | XZ turn then YW turn, then `k = dist / (dist − w)` |
| [chain/layer1.s](/workspace/chain/layer1.s) | the hello program | Already assembled and run. Not part of the field |
| [chain/cubexor.s](/workspace/chain/cubexor.s) | `pxor` loop | XOR of the cube. Measured on all 16,777,216 bytes |

`sim_plane(q, r, xy)` writes `√3 (q + r/2)` and `1.5 r`. That is the cartography of layer L1.

`sim_fold(z, h, phi, out)` writes `z cos phi − h · 2.4 sin phi`. `z` is the sheet position `u · 2.4`. `h` is the cell value. `phi` is time. This is the only assembly entry for space-time.

`sim_project` yaws in XZ and divides by `dist + depth`. `sim_divide` divides by `dist − w`. They are different projections. Do not merge them.

## What to add, and only this

The field needs one new symbol so the height of a hex cell is the same number the 4D picture folds.

```
sim_hex(q, r, u, w, out)
  out[0], out[1] = sim_plane(q, r)
  out[2]         = u * 2.4
  out[3]         = sim_fold(out[2], h, w)     # h is passed in xmm... see below
```

`h` is the noise value. Assembly does not own the noise. The hash is integer and already matches between TypeScript and Rust (`0x4b4b5233`, the five checked samples). Putting the hash in `space.s` would create a third copy. Rust computes `h`, then calls the fold.

So the new symbol is smaller than `sim_hex`:

```
# sim_lift(u, h, phi, out) -> two doubles
#   out[0] = u * 2.4                 sheet height, before time
#   out[1] = fold(out[0], h, phi)    sheet height, after time
```

Calling convention:

- `xmm0` = `u` as f64
- `xmm1` = `h` as f64
- `xmm2` = `phi` as f64
- `rdi` = pointer to two f64s

Implementation reuses the `twofour` constant and the `cos@PLT` / `sin@PLT` sequence already in `sim_fold`. No new rodata except a comment. `build.rs` already compiles `space.s`. No new file.

Rust side, native only:

```
fn lift(u: f64, h: f64, phi: f64) -> (f64, f64)
```

under `cfg(sim_asm)` call `sim_lift`. Under `cfg(sim_rust)` use the same two lines. The wasm field does not need this symbol. The page can keep calling `foldValue` in TypeScript until the field moves. When the field moves, it calls the wasm export that uses the Rust formula, and the native test checks `sim_lift` against that formula.

## What not to write

- No AES in assembly. The cipher is WebCrypto AES-GCM in [src/lib/noisemap.ts](/workspace/src/lib/noisemap.ts). A second implementation will diverge.
- No gzip in assembly. Decompression is `DecompressionStream` and, on the chain tool, system gzip. [chain/MEASURED.md](/workspace/chain/MEASURED.md) records that `gzip -dc` reads the packer output.
- No Reed-Solomon in assembly. Recovery stays in the Rust `heart-chain` binary that already restored `SOURCE.md` and the cube.
- No per-pixel loop for the page in assembly. The page draws tens of hexes. The `pxor` loop is for 16-byte chunks of a stored cube, which is a different job.

## Test that must pass before the symbol is called a field primitive

1. `sim_lift(1, 0.5, 0.9)` equals `(2.4, 2.4·cos(0.9) − 0.5·2.4·sin(0.9))` within `1e-12`.
2. `sim_lift` at `phi = 0` returns `(u·2.4, u·2.4)`. Time zero does not move the sheet.
3. The existing `plane`, `fold`, `project`, `spin`, and `divide` tests stay green. This symbol does not replace them.
