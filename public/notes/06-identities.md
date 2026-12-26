# The identities, in the order they matter

These are the checks already on the Math page. This note does not add one. I counted 40 claim titles in the list. The groups below name the ones about the hexagon, the block, and the bytes.

## The hexagon

Side, apothem, the six neighbors, the square corners, the plane map, the area of one axial step, the wall, and the scale.

- A regular hexagon’s side equals its radius
- The apothem is R √3 / 2
- The hex lattice has six equal neighbors
- A square’s corners are outside the hexagon
- The plane map cancels
- One axial step has the area of one tile
- The cell wall is the midpoint
- Every neighbor is scale 2
- The scale is a norm

## The block

Three sheets, the slice, one cell as a chain, every cell the same chain, the bond chain, the slice holding that bond, the sheet copying the bond, and a bond staying in its sector.

- Three sheets are three copies of the disk
- The 2D slice is one sheet
- One cell is a chain of three, not the disk
- Every cell has the same chain
- The bond chain closes around one cell
- The slice holds the bond chain
- The sheet copies the bond chain three times
- A bond stays in its sector

## The bytes

The roof buffer, the sector disks, the pad XOR, one missing chunk, and two parities.

- The roof buffer is 28 bytes plus 40 bytes a cell
- Three sectors are three disks
- The pad XOR is its own inverse
- One missing chunk is the XOR of the rest
- Two parities fix two missing bytes

## What a failure means

A title that does not hold means the drawing and the formula disagree. These titles are checked by the program. This note does not say that any of them currently fail.
