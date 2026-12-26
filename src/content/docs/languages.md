# What this is

A place comes before a disk. The place is one hex cell, named by the axial pair (q, r). The third axis is s = −q − r, so the three axes name one point.

Six neighbors meet that cell. The angle between them is 60°. The chord of 60° equals the radius, because sin(30°) is 1/2. The tile is a hexagon because every edge is that same length.

The fourth axis is a walk on that same point. Assembly writes u = −1, then 0, then 1. The step is +1. Three heights, one cell.

The slice holds that walk at u = 0 across a radius-7 disk. The disk count is 3n(n+1)+1, and at n = 7 that is 169 cells. The sheet copies the disk onto the three heights, 507 cells. The sectors write the disk once for each height.

The ladder is the address of those drawings. The head is 44 bytes. It names the counts and the drawing pitch, 23. Each record is 32 bytes: q, r, u, the plane point, and the value. The records are 1 + 169 + 507 + 3×169 = 1184. 44 + 1184×32 = 37932 bytes.

The cell map is that one cell drawn as three layers of six corners. The head is 24 bytes. Eighteen records of 40 bytes make 744 bytes.

The field frame is one sample for each cell on the sheet: 16 bytes plus 32 bytes a cell, 16240 bytes for 507 cells.

The roof is the same cells with a 28-byte head and a 40-byte record, 20308 bytes for 507 cells.

A package is the file after gzip, cut into chunks, with a sector pad and two parity trails, inside 2,097,152 bytes. Chunk n belongs to sector n mod 3. The sector pad is the XOR of that sector. XOR returns the sector, so the pad rebuilds one chunk. Two parity bytes rebuild two bytes.

The witness is the measured room for a payload inside a Bitcoin transaction. Bitcoin Core 31 on regtest accepted 397,333 bytes at weight 400,000.

TypeScript states these counts. Rust measures the buffers. C++ sits beside Rust and reads the same assembly chain. Assembly writes the plane point and the chain.

The landing page draws the parts. The hex is one cell, chain u = −1, 0, 1, step +1. The slice is the radius-7 disk, 169 cells. The sheet is that cell at the three heights, 507 cells. The ladder bars are the record counts 1, 169, 507, and 507. The package bars are sectors 0, 1, and 2. The record bars are the map 744, the field 16240, the roof 20308, and the ladder 37932.

The room on the landing page is the package and the witness. The package is 2,097,152 bytes, in 32 chunks of 65,536 bytes. The accepted witness payload is 397,333 bytes at weight 400,000.

Recovery uses two parity blocks. PAR1 is the XOR of the chunk bytes. PAR2 weights each chunk in GF(2^8). One missing chunk rebuilds from PAR1. Two missing chunks rebuild from PAR1 and PAR2. Chunk n uses sector n mod 3. The sector heights are 0, −1, and 1.

The package file is an 84-byte header beginning with NMPK, then an 8-byte record for each chunk, then the gzip body, then PAR1, then PAR2. A witness payload is 397,333 bytes. A package of 2,097,152 bytes takes 6 witness transactions.

The header is 84 bytes. Bytes 0–3 are NMPK. Bytes 20–51 and 52–83 are the two SHA-256 values. Each stored byte is the gzip byte mixed with pad byte i mod 169. PAR2 weights chunk c by 2^c in GF(2^8), polynomial 0x11d.

A package of 2,097,152 bytes splits into 5 payloads of 397,333 bytes and a last payload of 110,487 bytes. Five payloads hold 1,986,665 bytes. Joining the payloads returns the package bytes.


