# Three buffers, not one

The witness, the catalog, and the roof are three different byte arrays. Adding them together does not make a larger file.

## The witness

397,333 bytes is the largest payload this one standard spend accepted. The weight at that size was 400,000. The next byte made the weight 400,001 and the node rejected the transaction.

That spend was not broadcast. No fee was paid. A catalog bigger than 397,333 bytes does not fit in one spend of this shape. It would be more than one transaction, and each one would be a real fee. That cost was not measured here, because nothing was sent.

## The catalog

The file on disk, when a gzip fits, is an NMPK package.

- Four magic bytes: N, M, P, K.
- One version byte, currently 1.
- One radius byte, 7. A reader refuses a package whose radius is not this disk.
- One sector-count byte, 3.
- The raw length and the gzip length, each a 32-bit integer.
- The chunk count and the sector count, each a 16-bit integer. The sector count must be 3.
- SHA-256 of the raw file, 32 bytes, at offset 20.
- SHA-256 of the gzip, 32 bytes, at offset 52.
- The header is 84 bytes.

After the header, each chunk has an 8-byte record: offset, then length. The gzip is then stored in that order. Each stored byte is the gzip byte XOR a pad byte.

The pad is not the file. Sector 0 uses u = 0, sector 1 uses u = −1, sector 2 uses u = 1. The pad is one byte per cell of that disk, 169 bytes, and it repeats along the chunk. XOR is its own inverse, so the same pad puts the gzip byte back.

After the body, PAR1 and PAR2. Each begins with 4 magic bytes and a 32-bit width.

- PAR1 is the XOR of the stored chunk bytes at that index. A missing byte is the parity XOR the bytes that remain. XOR of a byte with itself is 0, so the pad cancels when it is applied twice.
- PAR2 multiplies each stored byte by 2 raised to the chunk index, in GF(2^8), and XORs those products. Two missing bytes are then two equations. A third missing byte is not fixed by two equations.

The package is header, plus 8 bytes times the chunk count, plus the gzip, plus two parity blocks. If that total is greater than 2,097,152 bytes, writeCatalog throws and the file is not stored. There is no second, larger box.

## The roof

The roof is the drawing record. Its header is 28 bytes. Each cell is one 40-byte record: the address, the plane point, the folded height, the value.

507 cells are 28 + 507×40 = 20,308 bytes. The middle sheet in that buffer is the 169 cells at u = 0. At time zero the center cell, q = 0, r = 0, u = 0, has folded height 0. The locked sample of the value at that cell is checked on the Math page.

The roof is not the witness and not the catalog. Losing the roof does not hide a file inside it. The file, if it was stored, is the NMPK package.

## What a reader does

Read the magic. Refuse a wrong version, a wrong radius, or a sector count that is not 3. Undo the pad on each chunk. Check the gzip hash. Gunzip. Check the raw hash and the raw length. A mismatch throws. The restored bytes are the bytes that were given, not a generated span.
