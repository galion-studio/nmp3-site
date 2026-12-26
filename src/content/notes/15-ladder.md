# The ladder

LAD1 is the address of the drawings. It is not a stored file.

- One cell, the slice, the sheet, and three sectors.
- The slice is a radius-7 disk, 169 cells. The sheet is 507. Three sectors are 3×169.
- The records are 1 + 169 + 507 + 507 = 1184.
- The head is 44 bytes. Each record is 32 bytes.
- 44 + 1184×32 = 37932 bytes.
- The cell map is 744 bytes. The field frame is 16240 bytes. The roof is 20308 bytes. The ladder is none of those.
- The stored pitch is 23. The chain step is +1. The pitch is not the step.

The block on Field is unchanged.
