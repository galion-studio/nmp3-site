# HANDOVER — NMP3

For the next Grok session. Read this file before editing. The live site opens on the Landing page. The block is on Field and must stay there.

Document title in the running app: `NMP3 — Noise, Map, Plane` (`src/routes/__root.tsx`).

The user later asked what N, M, P, and 3 should mean as a slogan for an open storage and recovery tool, in the spirit of Bitcoin: encryption, decryption, save, launch, and witness, with a small honeycomb sector inside a larger sector of chunks. That slogan was asked for and was not locked into a second official expansion. Do not rename the app, and do not invent a new expansion of the letters, unless the user writes the slogan and asks for it to be the title.

## Read this first

- The user is not a local developer. They see the live preview. Do not ask them to run commands.
- Do not move, restyle, or replace the Field drawings. The user rejected a robot/agent graphic that removed the slice. The sentence they used was that the space must stay: the block, the slices, and `u = −1, 0, 1`.
- Landing is `/`. Field is `/field`. Origin (`/origin`) renders the same Landing component.
- One cell is a chain, not a stack. The user corrected this more than once. "Stacking" was the wrong word. The chain step is `+1`. The sheet pitch `23` is only a drawing gap.
- Do not draw the 507-cell disk inside the cell view. The user rejected that picture as "multiple cells" and said the work was still on the one cell.
- Do not claim that 200 GB, 600 MB, or 1 GB of an arbitrary file fits in 2 MB. That was asked, tested against the writer, and refused. A seed invents bytes. It does not return a file it was never given.
- Do not add bit-superposition, noise-mashing-as-storage, or "active hallucinating packets" as if they were physics or a working codec. Those ideas were explored in the chat and were not built, because they do not store the missing bytes.
- Assembly and Rust are the machine for the lattice. The catalog writer is TypeScript. Do not replace either with a second invented compressor.
- When the user says "spawn N agents", give each agent a file the others are not editing. Integrate after. Do not let two agents rewrite Field.
- Auth and database stay off. No accounts were requested.

## What this project is

NMP3 is a witness-sized archive addressed by a hex lattice.

A file is stored only when gzip, the chunk table, and two parity blocks fit in 2,097,152 bytes. Each gzip chunk is mixed with a sector pad. The pad is one byte per cell of one sheet. The sheet is the address of the pad. It is not a hidden copy of a larger file.

The pictures show one cell, then the chain of three heights, then the slice, the sheet, the sectors, and the chunks. The Math page checks the identities. The Landing page is the research record from the first question.

## Memory — from the first message

This is the research path. Later sessions kept treating the rejected ideas as if they had been built. They were not.

1. The first question was how long a message can be in a Bitcoin transaction, if the archive has to be read later. The picture was model weights, or a QR of them, cut into packets, with a program that decompresses and reassembles. An apocalypse framing followed: if enough people keep the blocks, can the weights be rebuilt.
2. The next ask was a concrete archive for small high-value code. A header with magic, version, total size, chunk count, and a hash. Chunks of about 20–80 KB. Erasure coding. Then a harder wish: even the largest chunk missing should still be recoverable.
3. Cost was asked. The user did not want the witness discount as the design, and did want as many witnesses as possible. Nothing was broadcast, so no fee was paid and no fee number exists.
4. An 18-packet design was discussed (12 data + 6 parity), with the reader program inside the packets, and a target of at least 2 MB compressed. What shipped is not that 18-packet layout. What shipped is one NMPK file: gzip body, 64 KB chunks, 3 sector pads, PAR1 and PAR2.
5. A witness spend was measured before the package existed. See "What was measured".
6. Later asks tried to put more than the budget allows into the same 2 MB: "latest cryptography", a pyramid of sectors, assembly that unpacks noise, source code mashed into noise, a bit split into a superposition (4% and then 48/48 of 0 and 1), 1 GB decoded from a 2 MB base, then "continue from 150 MB", then pure generation from a seed, then packets that think, morph, and talk to each other. Those are not the program.
7. A 600 MB dummy and then "the real 600 MB decompressed from noise" were asked. The honest result stayed the catalog: the gzip fits, or the writer throws. Generated spans are not the file.
8. `.kkrieger` was kept as the comparison that is real. 97,280 bytes. Its authors say a conventional store of that game would be about 200–300 MB, because a texture there is a creation history. Source named in the program: the jaromil/kkrieger-werkkzeug3 README, read 21 Dec 2026. That is one baked recipe. It is not a compressor for an arbitrary 200 GB file.
9. The geometry that replaced the rejected compression story is the hex lattice. Axial coordinates. Three heights. The user then spent many turns forcing the picture back to one cell. They rejected stacked prisms, square grids sold as hexes, and a cell view that drew many cells. They asked for the chain in vector space, and for the chain to be assembly, not a stack of honeycombs.
10. They asked for the preview to teach an ordinary person, then for a main page plus an agent and a robot. They immediately rejected the graphic that replaced the slice. What they had meant was text: notes for a robot, and text maps for agents. The graphics were restored.
11. They asked for a new landing from point 0, with real files, and for everything to be on the web. The landing was first placed at `/origin` while `/` stayed the field. They asked where the landing was. `/` is now the landing. The field moved to `/field` without changing the drawings.
12. Further notes, the live check count, and the chunk-to-sector rule were added. The last code change made the Math check call the same functions the catalog uses when it writes.

An earlier chat was cited by the user as `b79537c7-a4dc-4c58-ad51-d512eacbbbf8`. This handover is the memory to carry. Do not assume a URL fetch of that chat is available.

## What was measured

Date of the run: 2026-12-21. Bitcoin Core `/Satoshi:31.0.0/`. Regtest. Standardness on. No mainnet peer. Not broadcast.

Tapscript: `OP_0 OP_IF`, payload in pushes of at most 520 bytes, `OP_ENDIF OP_1`. Witness is that script plus a 33-byte control block. The payload count is the raw bytes inside the pushes.

A 32-byte payload was accepted first (weight 403, vsize 101) so the script path was real.

Accepted sizes included 100000, 200000, 300000, 350000, 390000, and 397333.

- 397,333 bytes: allowed. Weight 400,000. Virtual size 100,000. txid `140f2616f9463b1dfc6a6dc0408be14fcb97df142e77e77510ebae436021f3a4`.
- 397,334 bytes: rejected, reason `tx-size`, weight 400,001.

OP_RETURN is a different, smaller construction. This number does not replace it.

The full note is `src/content/notes/00-witness.md`. A longer log may exist at `chain/WITNESS.md`. If the two disagree, the note and the log are the sources. Do not invent a third size.

## What was not built

- An uncompressed model inside one witness spend.
- A code that restores every missing chunk, including the largest one. PAR1 restores one missing chunk. PAR1 and PAR2 together fix two missing bytes. A third missing chunk is not determined.
- The decryption program stuffed into the measured witness. The reader is this software.
- 200 GB, or 600 MB, or 1 GB, recovered from 2 MB of noise.
- Splitting one bit into a superposition.
- Packets with states that think or talk to each other.
- A FitGirl-style "200 GB in 60 MB" result inside this package. The user asked for it. The writer still refuses a gzip that does not fit.

## The ladder

Each step is one object. Do not rename one as another.

- Cell. Axial `q`, `r`, and `s = −q − r`. Center is `0, 0, 0`. Plane point is `axial(q, r) = (√3 (q + r/2), 3r/2)`. Neighbor `(1, 0)` is `(√3, 0)`.
- Chain. Same `q`, `r`. Heights `u = −1`, then `0`, then `1`. Two links. Step `+1`. Pitch `3×7+2 = 23` is not the step.
- Bond. Six neighbors, in order: `(1, 0)`, `(1, −1)`, `(0, −1)`, `(−1, 0)`, `(−1, 1)`, `(0, 1)`. Each step has length `√3`. Adjacent dot product is `1.5` (60°). The six vectors sum to `(0, 0)`. Six links, not two. A bond does not change `u`.
- Slice. `u = 0` only. Radius 7. `3n(n+1)+1 = 169` cells. The bond loop is the disk of radius 1: 7 cells. `7` is not `169`.
- Sheet. Three disks. `3 × 169 = 507`. The star is the bond copied on three heights: 21 cells, 18 plane links, 14 u-links. `21` is not `507`. Across the disk, `169 × 2 = 338` u-links. `338` is not `507` and is not `23`.
- Sector. One disk, 169 cells. Pad order: sector 0 is `u = 0`, sector 1 is `u = −1`, sector 2 is `u = 1`. The chain visits them as 1, then 0, then 2. A bond stays in its sector.
- Chunk. At most 65,536 bytes of the gzip body. Chunk `n` uses sector `n mod 3`. A chunk is not a cell and not a sheet. The six tiles on Field are the assignment of the first six chunks.

## Three buffers — do not add them together

- Witness. 397,333 bytes in one standard spend of the shape above. Not broadcast.
- Catalog. Ceiling 2,097,152 bytes. Magic `N M P K`. Version 1. Radius byte 7. Sector count 3. Header 84 bytes. SHA-256 of the raw file at offset 20. SHA-256 of the gzip at offset 52. Then 8 bytes per chunk (offset, length). Then the gzip, each byte XOR the sector pad. The pad is 169 bytes, one per cell, and it repeats. XOR is its own inverse. Then PAR1 (`P A R 1`) and PAR2 (`P A R 2`). PAR2 multiplies by `2^c` in GF(2^8). If the total exceeds 2,097,152 bytes, `writeCatalog` throws and the file is not stored.
- Roof. Drawing record. 28-byte header plus 40 bytes a cell. 507 cells are 20,308 bytes. It is not the file and not the witness.

`chunkSector` and `sectorHeight` live in `src/lib/catalog.ts`. `writeCatalog` and `readCatalog` call `chunkSector`. The Math claim "Chunk n uses sector n mod 3" calls those functions, not a second copy of the formula. The Rust test `chunk_n_uses_sector_n_mod_3` checks the same six sectors and six heights.

## Site map

Nav order in `src/components/ViewSwitch.tsx`:

| Path | Label | What it is |
|---|---|---|
| `/` | Landing | Research record, map, live check count |
| `/field` | Field | The block. Cell, slice `u = 0`, sheet `u = −1, 0, 1`, sectors, chunks |
| `/origin` | Origin | Same component as Landing |
| `/chain` | Chain | Parity. One or two missing pieces can be rebuilt. A third cannot |
| `/hex` | Hex | The hex and its 2D slice |
| `/one` | One | The hexagon |
| `/solid` | Solid | The 3D hexagon |
| `/hyper` | Hyper | The 2D perspective |
| `/space` | Space | 2D, 3D, and 4D of the same field |
| `/volume` | Volume | Read and write one cell. Empty cells are not stored |
| `/pack` | Pack | A file is stored only when the gzip fits |
| `/live` | Live | The 2D map of the 4D field |
| `/bench` | Bench | Timings, then the identity list |
| `/release` | Release | What is shipped |
| `/poc` | Proofs | Identities next to the pictures |
| `/math` | Math | The identity list |

Reading order for a person is written in `src/content/notes/08-walk.md`. Landing first, then Field, then the pictures, then proofs and math.

## Notes on the landing

Source of truth: `src/content/notes/`. Copies served on the web: `public/notes/`. After editing a note, copy it to `public/notes/` or the download link is stale. The rendered text on the Landing comes from the source imports, not from `public/`.

| File | Role |
|---|---|
| `00-witness.md` | The measurement |
| `03-the-question.md` | What was asked and not built |
| `04-the-ladder.md` | Cell through chunk |
| `01-lattice.md` | The block |
| `02-package.md` | The package rule |
| `05-the-bytes.md` | The three buffers |
| `06-identities.md` | 22 of the Math titles, grouped |
| `07-machine.md` | What `sim_chain` and `sim_bond` write, and the Rust test names |
| `08-walk.md` | How to read the site |
| `09-the-rest.md` | The other Math titles, including the chunk rule |

`src/components/Landing.tsx` calls `mathClaims()` once. At the last check, 41 of 41 held. If you add a claim, update note 09 so the count in that note still matches the number of titles.

## Code map

- `src/routes/index.tsx` — route `/`, renders `Landing`.
- `src/routes/field.tsx` — the block page. Do not replace its sections.
- `src/routes/origin.tsx` — route `/origin`, renders `Landing`.
- `src/components/CellPreview.tsx` — one cell and the chain. Not the disk.
- `src/components/SliceSheet.tsx` — the slice, `u = 0`.
- `src/components/SectorRow.tsx` — three sectors.
- `src/components/ChunkRow.tsx` — six chunk tiles. Each shows sector and `u` from `chunkSector` / `sectorHeight`.
- `src/lib/geom.ts` — `hexCorner`, `axial`, `diskCount`, `sheetPitch`, `cellChain`, `bondChain`.
- `src/lib/mathproof.ts` — `mathClaims()`. Every identity the Math page shows.
- `src/lib/catalog.ts` — `PACKAGE_BYTES`, `CHUNK`, `SECTORS`, `chunkSector`, `sectorHeight`, `writeCatalog`, `readCatalog`.
- `src/lib/noisemap.ts` — `HEART_BYTES` is 2 MiB. `WITNESS_PAYLOAD` is 397333. `SPAN_200GB` is a generated span, not a stored file. Byte 0 and the last byte change when the map changes.
- `src/lib/roof.ts` — loads `space.wasm`, or builds the same roof locally.
- `src/lib/hex4.ts` — `HEX_RADIUS = 7`.
- `chain/sim/space.s` — the assembly the preview calls.
- `chain/sim/src/lib.rs` — Rust wrappers and tests. `sim_chain` / `cell_chain` write the plane point and then `−1, 0, 1`. `sim_bond` writes the six neighbor planes.
- `public/space.wasm` — the build the page fetches. Rebuild it when the assembly or the wasm exports change. A Rust-only test does not require a wasm rebuild.

Assembly comment at the top of `space.s` is the contract:

- `sim_plane` — axial to the plane.
- `sim_chain` — plane point, then `u = −1, 0, 1`. A chain, not a stack.
- `sim_bond` — six neighbor planes. Six links, not a sheet.
- `sim_sep` — `u * (3n+2)`. Sheet separation. Not the chain step.

## Checks that must stay true

- Side of the hexagon equals its radius.
- Six neighbors, each at distance `√3`, sum to 0.
- `q + r + s = 0`.
- Disk of radius 7 is 169. Three sheets are 507.
- Chain step is 1. Pitch is 23. Those are not equal.
- 338 u-links across the disk. Not 507.
- Bond loop is 6 links. Star is 21 cells. Slice holds 7 of the 169.
- Sector visit order of the chain is 1, 0, 2.
- Pad XOR restores the byte. A missing chunk byte is the XOR of the rest. Two parities fix two missing bytes.
- Chunk `n` uses sector `n mod 3`, and those sectors are heights `0, −1, 1`.
- Roof is 28 + 507×40 = 20,308 bytes. Center folded height at time zero is 0.
- A package over 2,097,152 bytes is rejected.
- The roof is 20,308 bytes. The sealed sample is 31,457,280 bytes, which is 20,308 × 1,549 + 188.
- The seal head is 40 bytes. The AES-GCM tag is 16 bytes.

The Rust test to re-run after a lattice change is in `chain/sim`: `cargo test`. The chunk test name is `chunk_n_uses_sector_n_mod_3`.

## How to continue

Continue the ladder or the record. Do not reopen the rejected compression.

Safe next work, if the user says continue:

- A new Math claim only when it checks a function that already exists.
- A note on the Landing when the claim needs a sentence a person can read.
- A Rust test next to the other chain tests when the rule is numeric.
- Assembly only when the machine itself must write the new value. Then rebuild `space.wasm`.

Unsafe next work:

- A new landing graphic that replaces Cell, Slice, or the sheet.
- A codec that claims to expand 2 MB into 200 GB of a file it was not given.
- A second sector order. The pad order is 0 → `u = 0`, 1 → `u = −1`, 2 → `u = 1`.
- Renaming chain back to stack, or using pitch 23 as the step.

## Preview

The app is served for the live preview on port 8080. `startup.sh` starts it. Leave the dev server running. `npm run typecheck` must pass before you say a change is done. Look at Landing and at Field after a change: the first heading on `/` is Landing, and Field still has the headings Cell, 2D slice, and Sheet, all layers.

Last verified state when this handover was written: the Proofs page showed 54 of 54 checks hold. The seal card stored a 31,457,280-byte repeated file and a 262,144-byte file with no repeated line. Both decrypted, including after one chunk and after two chunks were rebuilt. A wrong passphrase failed. A flipped byte failed. A second seal matched. A 3,145,728-byte random file was refused. Field still has the headings Cell, 2D slice, and Sheet, all layers.

## Session memory that the notes compress

Orders for the next session. These are the corrections the user made. Do not reopen them.

- The cell view must stay one cell. A picture of many cells was rejected.
- Stacking is the wrong word. The chain is assembly. The step is +1. The pitch 23 is the drawing gap.
- A request for a main page plus an agent and a robot was corrected: they meant text for a robot and text maps for agents, not a replacement of the slice.
- Landing is the first page. Field keeps the block, the slice at `u = 0`, and `u = −1, 0, 1`.
- They asked for a slogan for NMP3 as open recovery software in the spirit of Bitcoin. The running title remains `NMP3 — Noise, Map, Plane`. Do not invent a new expansion of the letters.
- They asked to pack 200 GB into 2 MB, then 600 MB, then 1 GB, including noise mashing and bit superposition. Those were not built. The catalog refuses a gzip that does not fit.
- The witness measurement is 397333 bytes accepted and 397334 rejected, on 2026-12-21, Bitcoin Core 31.0.0 regtest, not broadcast.
- When they say continue with N agents, each agent gets a different file.

This handover is the memory file for the next session. Path: `/workspace/HANDOVER.md`. A copy is served at `/HANDOVER.md`.

## Rust memory

From `chain/sim/src/lib.rs`: `cell_chain`, `bond_chain`, and `chain_ptr`.

- The safe path returns fixed arrays. Under `sim_rust`, `cell_chain` returns `[f64; 5]` and `bond_chain` returns `[f64; 12]`.
- Unsafe is the call into `space.s` with a pointer to that array. Under `sim_asm`, `cell_chain` passes the five-double array to `sim_chain`, and `bond_chain` passes the twelve-double array to `sim_bond`.
- `chain_ptr` stores `[f64; 5]` in the `thread_local` `CHAIN_FRAME` `RefCell` and returns a pointer that lasts until the next `chain_ptr`.
- 5 doubles are 40 bytes. 12 doubles are 96 bytes. That is the buffer size, not a file size.

## The public archive

Title: Open research for all humanity.

Description: A full open research project, to benefit all humanity, so we can build and explore the universe.

The Open page is `/open`. It lists every published file and links a zip. License is MIT, copyright 2026 Galion Labs.

The archive omits dependency folders and build output. It does not omit the notes, the assembly, the Rust, or the package writer.

Publishing does not move Field. The slice stays `u = 0`. The sheet stays `u = −1, 0, 1`.

A file is stored only when the gzip fits in 2 MiB. The archive being public does not change that.

## Measured public archive

- The Open page states the file count and the zip size. They are written with the archive.
- 17 files under artifacts/ were unreadable (I/O error) and are not in the archive
- 17 files under artifacts/ were unreadable (I/O error) and are not in the archive
- Title remains "Open research for all humanity"
- Description remains "A full open research project, to benefit all humanity, so we can build and explore the universe."
- Field was not moved

## Field frame

FLD1 is 16 bytes plus 32 bytes a cell. For 507 cells that is 16,240 bytes. The roof is 28 plus 40 bytes a cell, 20,308 bytes. They are not the same buffer.

At time zero the center sheets fold to −2.4, 0, and 2.4. The pitch 23 is not that fold.

The Rust test name is `field_sample_center_is_the_origin`. The Math claim title is "The field frame is 16 bytes plus 32 bytes a cell".

The frame is computed. It is not a stored file. Field drawings stay where they are.

## What a reader is told

The landing page has a section titled "What this is". The readme states the same limits.

NMP3 is a research record of one cell used as an address, and of a small package. The chain step is +1. The pitch 23 is the drawing gap. Field keeps the block, the slice at `u = 0`, and `u = −1, 0, 1`.

A file is stored only when the gzip fits in 2,097,152 bytes. 200 GB is not inside that package. The witness measurement stays 397,333 accepted, 397,334 rejected, regtest, not broadcast.

The git repository is private. The Open page lists the files that ship with the running site. The license is MIT, copyright 2026 Galion Labs.

## Cell map

CEL1 is one cell. Three layers and six corners make 18 records. The head is 24 bytes and each record is 40 bytes, so the map is 744 bytes.

That is not the 507-cell disk, not the 16,240-byte field frame, and not the 20,308-byte roof.

The header stores the drawing pitch 23. The chain step stays +1. The pitch is not the step.

The Rust test that already checks this buffer is `cell_map_is_one_cell_three_layers`. The Math claim title is "The cell map is one cell, eighteen corners".

Field drawings stay where they are.

## Ladder bytes

LAD1 is the address of the drawings. It is not a stored file.

The records are 1 cell + 169 slice + 507 sheet + 3×169 sectors = 1184. The head is 44 bytes. Each record is 32 bytes. 44 + 1184×32 = 37932 bytes.

That is not the 744-byte cell map, not the 16240-byte field frame, and not the 20308-byte roof.

The stored pitch is 23. The chain step is +1. The pitch is not the step.

The Rust test is `ladder_holds_the_counts_and_the_pitch`. The Math claim title is "The ladder is 44 bytes plus 32 bytes a record".

Field drawings stay where they are.

## Landing page

The landing page is the header, the hex with the chain u = −1, 0, 1, the counts, the parts, and four collections.

The parts are the slice (169 cells at u = 0), the sheet (507 cells at u = −1, 0, 1), and the three sectors.

The collection drawings are the cell, the ladder bars (1, 169, 507, 507), the three sectors, and the four buffers (744, 16240, 20308, 37932).

The note bodies stay in the note files. Field drawings stay on Field.

## Room

The landing page has a Room section after Parts.

Chunks: the package is 2,097,152 bytes, 32 chunks of 65,536 bytes.

Witness: 397,333 bytes accepted at weight 400,000.

The math list includes the claim "The package holds 32 chunks".

## Recovery

The landing page has a Recovery section after Room.

PAR1 is the XOR of the chunk bytes. PAR2 weights each chunk in GF(2^8). One missing chunk rebuilds from PAR1. Two missing chunks rebuild from PAR1 and PAR2.

Chunk n uses sector n mod 3. The sector heights are 0, −1, and 1.

The math list includes the claim "The sector heights repeat".

## Layout

The landing page has a Layout section after Recovery.

The file is an 84-byte header, an 8-byte record for each chunk, the gzip body, then PAR1 and PAR2.

A witness payload is 397,333 bytes. A package of 2,097,152 bytes takes 6 witness transactions.

The math list includes the claim "A full package takes 6 witness transactions".

## Header

The landing page has a Header section after Layout.

The header is 84 bytes. The field widths are 4 + 4 + 4 + 4 + 2 + 2 + 32 + 32.

Each stored byte is mixed with pad byte i mod 169. PAR2 weights chunk c by 2^c in GF(2^8), polynomial 0x11d.

The math list includes the claim "The header is 84 bytes".

## Split

The landing page has a Split section after Header.

A package of 2,097,152 bytes splits into 5 payloads of 397,333 bytes and a last payload of 110,487 bytes.

witnessPieces and joinWitness live in src/lib/noisemap.ts.

The math list includes the claim "The last payload is 110,487 bytes".

## Seal

`src/lib/seal.ts` writes a file that is larger than the roof.

The roof is 20,308 bytes. The file is gzipped, sealed with AES-256-GCM, then stored by `writeCatalog`. The passphrase is `galion-heart-open`. PBKDF2 is SHA-256, 1,000 iterations, a 16-byte salt, and a 12-byte IV. The key is AES-256. The tag is 16 bytes.

The magic is `SEAL`. The version byte is 1. The head is 40 bytes: 4 magic, 4 for the version word, 4 for the raw length, 16 salt, 12 IV. The envelope is that head plus the cipher. The cipher is the gzip plus the 16-byte tag.

The repeated sample is one 64-byte line, 491,520 times. The text is `nmp3 cell q=0 r=0 u=-1 0 1 step +1` and a newline, 35 bytes, then 29 zero bytes. 64 × 491,520 = 31,457,280. 31,457,280 = 20,308 × 1,549 + 188.

Measured in the browser on 26 Dec 2026:

| File | Raw | Gzip | Cipher | Package | Chunks |
|---|---:|---:|---:|---:|---:|
| Repeated line | 31,457,280 | 91,615 | 91,631 | 222,907 | 2 |
| No repeated line | 262,144 | 262,245 | 262,261 | 393,616 | 5 |
| Random | 3,145,728 | 3,147,750 | — | refused | — |

On both stored files, decrypt matches. One wiped chunk matches after rebuild. Two wiped chunks match after rebuild. A wrong passphrase fails. A flipped stored byte fails. A second seal, with a new salt and IV, decrypts to the same bytes. The random file throws `compressed 3147750 does not fit in 2097152`.

The repeated file shrinks because the line repeats. The 262,144-byte file has no repeated line, so gzip grows it.

These five claims are in `mathClaims` and do not allocate the 31,457,280-byte file:

- The roof is 20,308 bytes
- The sealed file is 1,549 roofs and 188 bytes
- The seal line is 35 bytes of text and 29 zero bytes
- The seal head is 40 bytes and the tag is 16
- The dense sample is larger than the roof and smaller than the package

The live seal runs on `/poc`, in the card "Bigger than the map". Leave it there. Do not call `proveSeal` from `mathClaims`.




