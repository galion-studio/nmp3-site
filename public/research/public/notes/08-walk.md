# How to read this

## Open Landing first
The first screen is the record. Witness, then what was asked and not built, then the ladder, then the bytes. The note files are linked on that page.

## Then Field
/field is the block. One cell. Chain u = −1, 0, 1, step +1. Slice is only u = 0, 169 cells. Sheet is 507. Sectors are the three heights. Chunks are 65,536-byte pieces of a gzip, not cells. Do not describe a different picture.

## Then the pictures, in this order
- /hex — the hex and its 2D slice
- /one — the hexagon
- /solid — the 3D hexagon
- /hyper — the 2D perspective
- /space — 2D, 3D, and 4D
- /live — the 2D map of the 4D field
- /volume — read and write one cell
- /pack — the package, only when the gzip fits in 2 MiB
- /chain — parity. One or two missing pieces can be rebuilt. A third cannot.
- /poc — proofs next to the pictures
- /math — the identity list
- /bench — timings
- /release — what is shipped

## Stop here
A 200 GB file is not inside the 2 MiB package. The span on Field is generated from the map. Generation is not storage.
