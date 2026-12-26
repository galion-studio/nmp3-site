# What the machine writes

## sim_chain
It calls sim_plane for (q, r), then writes three doubles: −1, 0, 1. That is the chain. It does not write a stack of disks.

cell_chain returns those five doubles. The Rust path does the same: plane(q, r), then −1.0, 0.0, 1.0.

## sim_bond
sim_bond calls sim_plane six times and stores each (x, y) in the next two doubles. In order:

- (q + 1, r) at out[0..2]
- (q + 1, r − 1) at out[2..4]
- (q, r − 1) at out[4..6]
- (q − 1, r) at out[6..8]
- (q − 1, r + 1) at out[8..10]
- (q, r + 1) at out[10..12]

bond_chain returns those twelve doubles. The Rust path uses the same six steps. The file comment calls this six neighbor planes: six links, not a sheet.

## The checks
- chain_steps_u_by_one: cell_chain(0, 0) is about (0, 0, −1, 0, 1) with each step equal to 1, cell_chain(1, 0) has x near √3 and y near 0 with the same step of 1, and the span from the first of those three values to the last is not 23.
- chain_walks_one_sheet: the u = 0 sheet has 169 nodes, and for each of them cell_chain matches plane(q, r) then −1, 0, 1, both steps are 1 and neither step is 23, and the counted links are 338.
- bond_chain_closes: bond_chain(0, 0) matches plane of (1, 0), (1, −1), (0, −1), (−1, 0), (−1, 1), (0, 1), each of those points is √3 from the origin and not distance 1, the six x values and the six y values each sum to about 0, the first x is √3, there are 6 links and not 169, and the array length is 12.
- bond_angles_are_sixty: each of those six vectors has length √3, each neighbor is on the radius-7 disk with cube distance at most 1 and the farthest reach is 1, there are 6 steps and not 169 while the sheet has 169 cells, adjacent dots are 1.5 so the turn is π/3, opposite dots are −3, cell_chain(0, 0) is still −1, 0, 1, the bond array is twice the step count and a different length from the chain, and no three-wide window of the bond doubles is −1, 0, 1.
- star_is_three_bond_chains: the center chain is −1, 0, 1, each of the six neighbor chains has those same three values and a step of 1, bond_chain matches plane of those neighbors, and the counts are 7 columns, a star of 21, 18 plane links, and 14 u links, with the star equal to neither 507 nor 169.
- bond_stays_in_its_sector: the sectors of the chain values −1, 0, 1 are [1, 0, 2] and those three sectors differ, bond_chain has length 12, sector(0) is 0, seven cells times three sectors is 21 and not 507, and the first bond pair matches plane(1, 0).

the Field page draws this chain. This note does not move that drawing.
