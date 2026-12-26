# Header

The header is 84 bytes.

Bytes 0–3 are the magic NMPK.

Byte 4 is the version, 1. Byte 5 is the radius, 7. Byte 6 is the sector count, 3. Byte 7 is 0.

Bytes 8–11 are the raw length. Bytes 12–15 are the gzip length.

Bytes 16–17 are the chunk count. Bytes 18–19 are the sector count.

Bytes 20–51 are the SHA-256 of the raw bytes. Bytes 52–83 are the SHA-256 of the gzip.

4 + 4 + 4 + 4 + 2 + 2 + 32 + 32 = 84.

Each stored byte is the gzip byte mixed with pad byte i mod 169.

The pad is 169 bytes, one byte for each cell of the sector.

PAR2 weights chunk c by 2^c in GF(2^8). The polynomial is 0x11d. The weight of chunk 0 is 1.
