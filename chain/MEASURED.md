# What was run

Date of the run: 2026-12-21. Machine: this workspace. No mainnet peer was contacted.

`bitcoind` was Bitcoin Core v31.0.0, the release tarball `bitcoin-31.0-x86_64-linux-gnu.tar.gz` from `https://bitcoincore.org/bin/bitcoin-core-31.0/`. `getnetworkinfo` reported subversion `/Satoshi:31.0.0/`. The chain was regtest, started empty by that process.

## OP_RETURN size

`testmempoolaccept` was used to binary-search the largest `data` payload `createrawtransaction` would build into a transaction this node would accept.

- Largest accepted payload: 99,859 bytes
- That transaction's `decoderawtransaction` weight: 399,997
- That transaction's vsize: 100,000

399,997 is three under `MAX_STANDARD_TX_WEIGHT` (400,000) in Bitcoin Core v31.0 `src/policy/policy.h`. The search rejected the next byte above 99,859.

## The source file

`chain/SOURCE.md` was 5,502 bytes. `heart-chain pack` with k=4 and m=4 wrote 8 shards of 625 body bytes. System `gzip -dc` reads the packer's gzip member. That check is `system_gzip_reads_our_member`. `gcc -nostdlib -static` assembled `chain/layer1.s` and the program printed `hello world\n`. That check is `layer1_assembly_runs`.

## On the chain

Eight transactions, one shard each, were mined in one block.

- Tip: `0f711098b4243e23409ea96eeac9e71f6f70b5ad5c1d5a89eff99f08c5b5f905`
- The four data shards (indexes 0 through 3) were deleted after being read back from the block.
- Only the four parity shards were given to `heart-chain recover`.
- The output matched `SOURCE.md`: 5,502 bytes, byte for byte.

## One block, coinbase included

Date of this run: 2026-12-21. Same `bitcoind` v31.0.0. Fresh regtest datadir `/tmp/btc-blockfit`. No mainnet peer was contacted.

Twelve transactions were submitted. Each had one 99,859-byte OP_RETURN and a change output. `decoderawtransaction` weight of each was 399,949. That is not the 399,997-weight transaction from the size search above. Same payload, different transaction shape.

`generatetoaddress 1` then mined one block.

- Block: `0d08ccc494183c63edabe5d8f001d698d5c1b1150881b5ee308f67f73b72aeac`
- Block weight: 3,600,429
- Transactions in the block: 10
- Coinbase weight: 564
- Data transactions in the block: 9, each weight 399,949
- Left in the mempool: 3

The nine data-transaction weights plus the coinbase weight are 3,600,105. The other 324 weight units are the 80-byte header and the one-byte transaction count, at 4 weight units per byte: 81 × 4 = 324. 3,600,105 + 324 = 3,600,429.

Weight left under 4,000,000: 399,571. The next transaction of this same shape weighs 399,949, which is more than 399,571, so it did not fit. A tenth transaction of a smaller weight was not tried.

A 2,097,152 byte payload was not in this block. It was mined later, in the witness block recorded below.

## 2,097,152 bytes in one witness block

Date of this run: 2026-12-21. Same `bitcoind` v31.0.0. Fresh regtest datadir `/tmp/btc-2mib`. No mainnet peer was contacted.

The bytes are the first 2,097,152 bytes of the 256 cube at `/tmp/focal-cube.bin`. SHA-256 of those bytes: `a121db96c72f43a010519643849dc215b5b0229cfceb637e29fe845f3f72799d`.

They were split into six witness payloads: five of 397,333 bytes and one of 110,487. The inputs were confirmed before the spends were sent. One block held all six. The payloads were read back out of the witness scripts and concatenated. The result matched the 2,097,152 bytes.

- Block: `0cef3e4e46e85c6a4ac88af356eea316c2d7c99e5c9d4055338d9efe0813e99f`
- Height: 108
- Block weight: 2,112,387
- Transactions: 7, including the coinbase
- Coinbase weight: 564
- Five transactions at weight 400,000
- The last transaction weight: 111,499

5 × 400,000 + 111,499 + 564 + 324 = 2,112,387.

## 2,097,152 bytes as OP_RETURN

Date of this run: 2026-12-21. Same `bitcoind` v31.0.0. Fresh regtest datadir `/tmp/btc-op2m`. No mainnet peer was contacted.

The bytes are the same first 2,097,152 bytes of the cube. SHA-256 `a121db96c72f43a010519643849dc215b5b0229cfceb637e29fe845f3f72799d`. They were split into 21 payloads of 99,859 bytes and one of 113. Each payload was one OP_RETURN. The inputs were confirmed siblings, and the mempool held all 22 before the first of these blocks.

The large script uses `OP_RETURN` and then `OP_PUSHDATA4`. The 113-byte script uses `OP_PUSHDATA1`.

| Height | Block | Weight | Transactions | Payloads | Coinbase weight |
|---:|---|---:|---:|---:|---:|
| 103 | `373f73660e3a21ddedd10a48e9d67c72689479d890ec5e9e8493a4b9c5ffe22a` | 3,601,846 | 11 | 10 | 564 |
| 104 | `1e49682c9dc1dd0eb8203f326ab4df7c5c4818168e0ea3c97388c8bcfdaec7da` | 3,600,861 | 10 | 9 | 564 |
| 105 | `3f0ede6e43ad07ef215ce27a58a33d5eaaa87bf53e66f5fea7b3833017235fc4` | 1,200,879 | 4 | 3 | 564 |

Twenty-one transactions weigh 399,997. The 113-byte transaction weighs 985. It was in the first block. 9 × 399,997 + 985 + 564 + 324 = 3,601,846. The second block is 9 × 399,997 + 564 + 324 = 3,600,861. The third is 3 × 399,997 + 564 + 324 = 1,200,879.

The payloads were read back in chunk order and matched.



## The 101-byte example

Date of this run: 2026-12-21. Same `bitcoind` v31.0.0. Fresh regtest datadir `/tmp/btc-example`. No mainnet peer was contacted.

The eight files in `chain/examples` were each sent as one OP_RETURN. Each file is 101 bytes and starts with `SHR1`. `generatetoaddress 1` mined them in one block.

- Block: `3b1199a752f99551aaabc0d079457c3598a30abaaabd1c3304c3a75b2b2ab79b`
- Height: 102
- Block weight: 8,097
- Transactions: 9, including the coinbase
- Coinbase weight: 564
- First shard transaction weight: 937, two witness items
- The other seven: weight 896 each, one witness item

937 + 7×896 + 564 + 324 = 8,097. The 324 is the 80-byte header and the one-byte transaction count.

The four data shards, indexes 0 through 3, were deleted after being read from the block. `heart-chain recover` was given only shards 4 through 7. It wrote 36 bytes, `i xor 0xA5` for i from 0 through 35.

## One witness block

Date of this run: 2026-12-21. Same `bitcoind` v31.0.0. Fresh regtest datadir `/tmp/btc-witblock`. No mainnet peer was contacted.

Ten transactions were submitted. Each was the P2TR script-path spend from the witness measurement: 397,333 payload bytes, weight 400,000, vsize 100,000. The inputs were confirmed before any of these spends were sent. The mempool held all 10.

`generatetoaddress 1` then mined one block.

- Block: `69397216514e41190ef29921c8b5af768840ff8fa8e418dc1d193359fd826734`
- Height: 112
- Block weight: 3,600,888
- Transactions: 10, including the coinbase
- Coinbase weight: 564
- Data transactions included: 9, each weight 400,000
- Left in the mempool: 1

9 × 400,000 + 564 + 324 = 3,600,888. The 324 is the 80-byte header and the one-byte transaction count.

Weight left under 4,000,000: 399,112. The next transaction weighs 400,000, which is more than 399,112, so it did not fit.



