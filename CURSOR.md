# NMP3 handoff

Open this repository in Cursor. The app is the hex field. The mark is NMP3, bytes `4E 4D 50 33`. It is not MMP3 and it is not MPEG audio.

## Slogan

Noise. Map. Plane. Three sheets.

| Letter | Meaning |
|---|---|
| N | Noise. The field on the cells. Bytes that fit are XOR'd with it. |
| M | Map. The recipe: seed, frequency, octaves. The recipe rebuilds the field. |
| P | Plane. `x = √3 (q + r/2)`, `y = (3/2) r`. The map inverts. `q + r + s = 0`. |
| 3 | Three sheets, and three bond directions. |

## Do not change these

- Witness ceiling: **397,333** bytes. Bitcoin Core v31 regtest, standardness on. The next byte was rejected.
- Local heart budget: **2 MB**. A 2 MB map does not hold a 200 GB file. One chunk does not hold billions of bytes.
- Radius: **7**. 169 cells a sheet, 507 cells, 20,308 bytes in the ROOF buffer at time zero (28-byte header plus 507 records of 40 bytes).
- The center sample at time zero stays `0.5654138604`.

## Where the work is

- Lattice math and claims: [src/lib/mathproof.ts](src/lib/mathproof.ts)
- Noise map, gzip, AES-GCM of the recipe: [src/lib/noisemap.ts](src/lib/noisemap.ts)
- File seal, gzip then AES-256-GCM, then the NMPK catalog: [src/lib/seal.ts](src/lib/seal.ts)
- Plane, inverse, and hex scale: [chain/sim/space.s](chain/sim/space.s), called from [chain/sim/src/lib.rs](chain/sim/src/lib.rs)
- Pages: Hex, Live, Math, Bench, Proofs, Space, Chain, Solid, Hyper

## Proved, and locked by tests

- The plane map cancels.
- One axial step has area `3√3/2`, the same as the hexagon of circumradius 1.
- A neighbor is scale 2. The shared wall, halfway, is scale 1.
- The scale is a norm: homogeneous, zero only at the origin, triangle inequality.
- Each bond direction has `n(3n+1)` edges. At radius 7 that is 154.
- The boundary of one sheet is `6n` cells. At radius 7 that is 42.

Run the lattice tests with `cargo test --manifest-path chain/sim/Cargo.toml --offline`.
