# Field plan

Date: 2026-12-22. This is the plan for making the diamond field follow the 4D hexagon, with time, and for what that map is allowed to store. It uses only pieces that already exist in this repo. It does not add a new compression trick.

The picture on the front page is [src/components/NoiseWorld.tsx](/workspace/src/components/NoiseWorld.tsx). It walks a square `(x, z)` grid and lifts `stackFbm`. The 4D picture on Space is a hex disk: axial `(q, r)`, sheet `u`, value folded by time. Those are two samplers. The field has to use the hexagon one.

## First principles

1. One hexagon. Corner `k` is the angle `-π/2 + kπ/3` in [src/lib/geom.ts](/workspace/src/lib/geom.ts). The side equals the radius. The apothem is `R √3 / 2`. The Math page checks this.
2. The plane is axial, not square. `(q, r)` maps to `(√3 (q + r/2), 3r/2)`. Six neighbors, each of length `√3`. A disk of radius `n` has `3n(n+1)+1` cells. Radius 3 is 37 cells. Three sheets are 111 cells.
3. The third axis is the sheet `u ∈ {-1, 0, 1}`. That is the 3D picture.
4. Time is `w`. It is already the Space slider and the Live clock. The fold in [chain/sim/space.s](/workspace/chain/sim/space.s) is `z cos φ − h · 2.4 sin φ`. That is how the cell’s value enters the sheet axis. It is not a second geometry.
5. A stored map is bytes. A generated sample is not a stored file. The recipe regenerates the field. Only bytes written into the package come back out.

## What the field becomes

Keep the oblique camera in `NoiseWorld`: screen `x` from `(q − r)`, screen `y` from `(q + r)` minus height. Change the lattice.

| Now | After |
|---|---|
| Square loop `x, z` over `grid` | Axial disk, same cells as `latticeNodes()` |
| Height from `stackFbm` | Height from `hexValue(q, r, u, w)` |
| Mark is a 5×5 square | Mark is the one hexagon, drawn as a path |
| No clock | `w` advances. Pause stops it. The same `w` drives Space and Live |

The diamond silhouette can stay. It is the projection, not the lattice. The cells inside it become hexagons, and their heights are the 4D value at that time.

Do not sample the 256³ cube here. That cube is 16,777,216 bytes and is already described in [chain/CUBE.md](/workspace/chain/CUBE.md). The field on the page is a view of the recipe, not a dump of the cube.

## Cartography

A map is a placement of cells plus the rule that paints them. Four layers, one index each.

| Layer | Index | Count at the current radius | What a reader sees |
|---|---|---|---|
| L0 polygon | corner `k = 0..5` | 6 | The hexagon outline |
| L1 plane | axial `(q, r)` | 37 | The 2D disk. Marks point downhill |
| L2 sheet | `u` | 3 | The 3D stack. Same disk, lifted |
| L3 time | `w` | continuous | The 4D picture and the Live rows |

Live is the atlas of L1 × L3 at eight `z` columns and four `w` rows. Space is L1+L2+L3 in three projections. The front field should be L1+L2 at the current `w`, with the hexagon path from L0.

No layer may reuse another layer’s index. `u` is not `w`. A sheet is not a time. The square pack cube (`SIDE = 102`) is not this lattice. The Proofs page already says that.

## Linkage

One manifest binds the picture to the bytes. The heart package already starts with `HRTP` ([src/lib/noisemap.ts](/workspace/src/lib/noisemap.ts)). The next version adds the lattice identity so a reader knows which map the recipe paints.

```
HRTP
version            u8        3
span               u64       declared span, not a stored size
recipe_len         u32
lattice            4 bytes   "HEX3" for this disk
radius             u8        3
sheets             i8        -1, 0, 1
seed               u32       0x4b4b5233
frequency          f32       0.5
recipe bytes       recipe_len
```

Linkage is this header, the SHA-256 of the recipe, and the chunk list if the bytes were split for the chain. It is not a network. The wasm file `public/space.wasm` draws the same formulas. On x86 the assembly in `space.s` and `hyper.s` is what the native tests call. The browser does not run that assembly.

Chunk identity, already measured and already used:

- Witness payload that this node accepted: 397,333 bytes. The next byte was rejected. [chain/WITNESS.md](/workspace/chain/WITNESS.md).
- OP_RETURN payload accepted here: 99,859 bytes.
- Reed-Solomon `k=4`, `m=4` recovered `SOURCE.md` (5,502 bytes) from parity only, and recovered the 16,777,216-byte cube the same way. [chain/MEASURED.md](/workspace/chain/MEASURED.md).

Order of a full read:

1. Collect chunks. Missing data chunks are filled from parity, up to `m` losses.
2. Check the SHA-256 against the manifest.
3. Split salt (16), IV (12), and the AES-GCM body.
4. Decrypt, then gzip-decompress. That yields the recipe records, 40 bytes each, at most 8.
5. Replay `hexValue` at `(q, r, u, w)`. That is the field.
6. If a residual prefix was XOR’d into the noise, XOR it back. Bytes past that prefix were never stored.

## What can be stored

| Object | Bytes | Round-trips |
|---|---|---|
| One map record | 40 | Yes, after gzip and AES-GCM |
| A stack | 6 + n × 40, n ≤ 8 | Yes |
| Heart budget | 2,097,152 | The package must fit |
| Residual prefix | whatever room remains after the 17-byte heart head and the recipe | Yes, and only that prefix |
| A 200 GB file | does not fit | No. `chainPlan` counts the witness transactions. It does not shrink the file |

`virtualBytes` on a layer is a label of how big the field would be if every sample were stored. The packed recipe does not grow when that label changes. The front page already says this. The plan keeps it.

XOR with the generated noise hides a prefix. It is not encryption. It does not compress. Flipping those bits back requires the same seed and the same coordinates.

## Encryption

What the code does today, in `packMap`:

1. Encode the record.
2. Gzip it.
3. Derive an AES-256-GCM key with PBKDF2-SHA-256, 1000 iterations, from the passphrase `galion-heart-open` and a random 16-byte salt.
4. Encrypt with a random 12-byte IV. The tag is the last 16 bytes of the WebCrypto ciphertext.

The passphrase is in the source. Anyone with the repo can open a package. That is a format seal against accidental edits, not a secret. Do not describe it as a private cipher.

If a package later needs to keep a file from a reader who has this source, the passphrase has to come from outside the repo, and the PBKDF2 iteration count has to go up. That is a separate decision. This plan does not pretend the current key is secret.

AES-GCM fails closed. A wrong key or a flipped ciphertext byte throws on decrypt. Do not catch that and “repair” the field. A failed decrypt is not a map.

## Decompression

Regeneration and decompression are different.

- Recipe bytes: decrypt, gunzip, decode the 40-byte records. Exact.
- Field samples: computed from those records and `(q, r, u, w)`. Exact for the same code, and not stored.
- Residual prefix: XOR with the same noise bytes. Exact for the stored length only.
- Shards: Reed-Solomon, then the steps above. Exact if at least `k` shards survive.

There is no step that inflates 2 MB of recipe into a 200 GB file that was not written in. The span field in the heart header is a declared number. It is not a decompressed length.

## Order of work

1. Teach `NoiseWorld` to take `w` and draw `latticeNodes()` with `hexValue`. Keep the oblique camera.
2. Drive `w` from one clock shared with Live, or from the Space slider. One control, not two meanings.
3. Stamp the lattice identity into the next heart version. Old `HRTP` versions 1 and 2 still open.
4. Leave the assembly and the wasm on the formulas they already match. The plans for changing them are [chain/PLAN-ASSEMBLY.md](/workspace/chain/PLAN-ASSEMBLY.md) and [chain/PLAN-RUST.md](/workspace/chain/PLAN-RUST.md).
