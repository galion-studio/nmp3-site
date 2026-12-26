# Focal cube

Date: 2026-12-21. The cube was generated in this workspace. It was later mined on regtest, in the section below.

The cube has side 256. Coordinates run from 0 through 255. Fully populated means one byte per voxel, so the raw size is 256 × 256 × 256 = 16,777,216 bytes.

The focal set is the inscribed sphere. A voxel is inside when the center of that cell, `(x + 0.5, y + 0.5, z + 0.5)`, is within 128 of the cube center. The count of those cells is 8,783,848. That is the populated size of the sphere alone. It is not a smaller encoding of the cube.

The byte in cell `x + y × 256 + z × 65536` is the one-layer stack byte for that offset. The layer is seed `0x4b4b5233`, 5 octaves, grid 96, frequency 1.7, persistence 0.55, lacunarity 2. Five offsets were checked against the app before the file was written. SHA-256 of the 16,777,216 bytes: `9f3c71190c3a6b3c7f336719a4f14ddd1ade5f8638815fe744d18b1f58579863`.

Stacking does not shrink this. One written cube is still 16,777,216 bytes, however many maps are averaged into each byte. Eight stored cubes, one per map, would be 134,217,728 bytes.

## Tree

`heart-chain pack` with k=4 and m=4 wrote 8 shards. Each body is 4,194,970 bytes. `heart-chain tree` hashes each shard file with SHA-256, then pairs those hashes. An odd leftover is promoted unchanged. The root of all 8 was `11cc3383ffe28ae793a0cad2bc41d04be595f8fd3c6412502be1de532782aae1`.

Shards 0 through 3, the data shards, were then deleted. `heart-chain recover` using only shards 4 through 7 wrote 16,777,216 bytes. The SHA-256 matched the cube.

## Mined on regtest

Date of this run: 2026-12-21. Bitcoin Core v31.0.0. Fresh regtest datadir `/tmp/btc-cube`. No mainnet peer was contacted.

The 16,777,216 bytes were split into 43 witness payloads: 42 of 397,333 bytes and one of 89,230. The inputs were confirmed before any spend was sent. The mempool held all 43. Five blocks then took them. The payloads were read back from the witness scripts and put back in chunk order. SHA-256 matched `9f3c71190c3a6b3c7f336719a4f14ddd1ade5f8638815fe744d18b1f58579863`.

| Height | Block | Weight | Transactions | Cube transactions | Coinbase weight |
|---:|---|---:|---:|---:|---:|
| 145 | `505de3a903ea9e8e47ae83d236d7e3ee3eba5b0d03145a5a0441f555707f9de2` | 3,691,012 | 11 | 10 | 568 |
| 146 | `2595aec0ff48677f4bd30c702da1e16273bf50a7699ea4638b463f45657f09fd` | 3,600,892 | 10 | 9 | 568 |
| 147 | `68ab4e9d7efaecb2d914f97d88b2c92d4884c0f7fa8b4754e2d945da0f94c7cf` | 3,600,892 | 10 | 9 | 568 |
| 148 | `7f046db628ee1a46a33cc6eb181169de6fec3b0c6092b70aa986d9d5d252492f` | 3,600,892 | 10 | 9 | 568 |
| 149 | `1335ba89c105ce1c4acdeaf629990003f938d56c358d4606f535039ccee87e3e` | 2,400,892 | 7 | 6 | 568 |

Block 145 held the 89,230-byte payload, weight 90,120, plus nine transactions of weight 400,000. 9 × 400,000 + 90,120 + 568 + 324 = 3,691,012. The other three blocks of nine are 9 × 400,000 + 568 + 324 = 3,600,892. The last block is 6 × 400,000 + 568 + 324 = 2,400,892.

The 169 OP_RETURN transactions were not built.

## Full-cube XOR

The same 16-byte `pxor` loop was run on all 16,777,216 bytes. The second map was the constant byte `0xA5`. There is no tail: 16,777,216 divides by 16. The written result matched `cube[i] xor 0xA5` at every byte. SHA-256 of that result: `c1b4b6f9e501cec0329ac94fb272785973bc48133cdcde46aa67813dc3a68e49`.


