# The field frame

FLD1 is the computed frame. The head is 16 bytes. Each cell is four numbers, x, y, folded, and h, which is 32 bytes.

- Three sheets of a radius-7 disk are 507 cells.
- 16 + 507×32 = 16240 bytes.
- The roof is a different buffer: 28 + 507×40 = 20308 bytes.
- At time zero the center sheets fold to −2.4, 0, and 2.4. The pitch 23 is the drawing gap, not this fold.
- The frame is computed from the cell. It is not a file that was stored, and it is not 200 GB.

the block on Field is unchanged.
