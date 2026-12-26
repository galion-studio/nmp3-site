# The ladder, one step at a time

Each step is one object. The next step does not rename the previous one.

## The cell

A cell has axial coordinates q and r, and a cube coordinate s = −q − r. So q + r + s = 0 at every cell. The center is q = 0, r = 0, s = 0.

The plane point is axial(q, r) = (√3 (q + r/2), 3r/2). The center is the vector (0, 0). The neighbor q = 1, r = 0 is the vector (√3, 0).

This is one address. It is not the disk.

## The chain

The same address has three heights: u = −1, then u = 0, then u = 1. The step is +1. q and r are copied. They do not move when u moves.

There are two links on one cell. A neighbor has the same two links. The step on the neighbor is still 1.

The sheet pitch is 3×7+2 = 23. That number is the gap used so two drawn sheets do not touch. It is not the chain step. 1 is not 23.

A chain is not a stack of extra honeycombs. Stacking was the wrong word. The assembly writes the plane point and then the three values of u.

## The bond

Around the center, six neighbors, in order: (1, 0), (1, −1), (0, −1), (−1, 0), (−1, 1), (0, 1).

Each step has length √3. The dot product of one step with the next is 1.5, which is √3 × √3 × cos 60°. The turn is 60°. The six vectors sum to (0, 0), so the loop closes.

That is 6 links. The u-chain is 2 links. 6 is not 2. A bond changes q and r. It does not change u.

## The slice

The slice keeps u = 0. It does not contain u = −1 or u = 1.

The disk of radius n has 3n(n+1)+1 cells. Radius 7 has 3×7×8+1 = 169 cells.

The center and its six neighbors are the disk of radius 1, which is 7 cells. All 7 sit inside the 169. The other 162 cells of the slice are not the bond loop. 7 is not 169.

## The sheet

The sheet is three copies of the disk, stored as u = −1, then 0, then 1. 3 × 169 = 507 cells.

The bond loop, copied onto the three heights, is the star. Seven columns, three layers, 21 cells. Plane links in the star: 6 × 3 = 18. U-links in the star: 7 × 2 = 14. 21 is not 507.

Across the whole disk, each of the 169 columns has the same two u-links. That is 338 links. 338 is not 507, and 338 is not the pitch 23.

## The sector

A sector is one disk, 169 cells. It is one sheet, not the stack of three.

Sector 0 is u = 0. Sector 1 is u = −1. Sector 2 is u = 1. That is the order of the sector pad. It is not the order of the chain.

The chain visits them as sector 1, then sector 0, then sector 2. Each step of u changes sector. A bond stays in the sector it started in.

Each sector holds 7 cells of the star. Three sectors hold 21. The sheet is still 507.

## The chunk

A chunk is at most 65,536 bytes of the gzip body. Chunk n is mixed with sector n mod 3.

A chunk is not a cell, not a slice, and not a sheet. The six tiles on Field are the assignment of the first six chunks. They are not a stored file.
