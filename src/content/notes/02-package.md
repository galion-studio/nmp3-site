# What the package holds

Note 2 of NMP3. What is actually stored.

The catalog writes an NMPK package. The magic bytes are NMPK. The largest package it will write is 2,097,152 bytes (2 MiB).

A file is gzipped, then split into chunks of at most 65,536 bytes. There are 3 sectors. Chunk n is mixed with sector n mod 3. The sector pad is one byte per cell, 169 bytes. That pad is not the stored file.

The package is written only when the gzip fits in 2 MiB. A larger gzip is not stored.

PAR1 and PAR2 sit after the body. One missing chunk can be rebuilt from the XOR of the rest. Two missing bytes can be fixed by the two parities. A third missing chunk cannot.

The witness measurement is separate. One standard spend holds 397,333 bytes. A package larger than that needs more than one transaction. Nothing in the measurement was broadcast.

# What it does not hold

A 200 GB file is not inside the 2 MiB package.

The 200 GB span on the Field page is generated from the map. Generation is not storage. Byte 0 and the last byte of that span are produced by the recipe. They are not a stored 200 GB blob.

.kkrieger is the comparison already used: 97,280 bytes. Its authors say a conventional store of that game would be about 200–300 MB, because textures are a creation history, not pixels. Source named in the app: jaromil/kkrieger-werkkzeug3 README, read 21 Dec 2026. This pack is that method. It does not contain a specific 200 GB game that was never baked into the recipe.

# Order of the work

1. Measure the witness (397,333 bytes).
2. Keep the hex block: one cell, chain u = −1, 0, 1, slice of 169, sheet of 507, three sectors.
3. Store a file only when the gzip fits. Refuse it when it does not.
