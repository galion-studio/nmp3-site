# Heart source

This file is the payload. It is not a recovered ancient archive. It was written in this repository, then gzip-compressed, split, and protected with Reed-Solomon. The decoder checks SHA-256 before it will call the result restored.

The first layer is the hard one: how to get the bytes back when some packages are missing. Everything after that is ordinary programs.

## Layer 0 — recover the packages

### Facts read from the sources

These numbers were read from the named files. They are not estimates.

Consensus, Bitcoin Core v31.0 `src/consensus/consensus.h`, tag `v31.0`:

- `MAX_BLOCK_WEIGHT = 4000000`
- `WITNESS_SCALE_FACTOR = 4`

The comment above the first constant says it is the maximum allowed weight for a block, and points at BIP 141.

BIP 141, file `bip-0141.mediawiki` in the `bitcoin/bips` repository:

- Block weight is base size times 3, plus total size.
- A block is valid only if block weight is less than or equal to 4,000,000.
- Transaction weight is base transaction size times 3, plus total transaction size.
- Virtual transaction size is transaction weight divided by 4, rounded up.

Base size is the transaction without witness data. Total size includes witness data. A witness byte therefore adds 1 to the weight. A non-witness byte adds 4.

Policy, Bitcoin Core v31.0 `src/policy/policy.h`, tag `v31.0`:

- `MAX_STANDARD_TX_WEIGHT = 400000`
- The comment says this is the maximum weight for transactions the node is willing to relay or mine.
- `MAX_OP_RETURN_RELAY = MAX_STANDARD_TX_WEIGHT / WITNESS_SCALE_FACTOR`

400000 divided by 4 is 100000. That matches the Bitcoin Core 30.0 release note, which says `-datacarriersize` is increased to 100,000 by default, “which effectively uncaps the limit (as the maximum transaction size limit will be hit first).” The same note says multiple OP_RETURN outputs are permitted, and the limit applies to the aggregate size of those scriptPubKeys, not including the scriptPubKey size itself.

What follows from those facts, and is labeled as such:

- A payload of 2,097,152 witness bytes is 2,097,152 weight units for the witness part alone. That is under the 4,000,000 block limit and over the 400,000 standard-transaction limit. It is not one standard transaction. It can fit in one block only as several transactions, or as one transaction a miner accepts outside standard policy.
- How many bytes of OP_RETURN this exact `bitcoind` will accept is not in those header files, because the rest of the transaction also has weight. The regtest script measures it with `testmempoolaccept` and writes the number down. Until that script has been run, the number is unknown.

### Package

`heart-chain` (this directory) does the packing. The libraries are the ones already used for this job, pinned in `Cargo.toml`:

- `flate2` 1.1.11, gzip
- `sha2` 0.11.3, SHA-256
- `reed-solomon-erasure` 6.0.0, GF(2^8) Reed-Solomon

System `gzip` must be able to read the gzip member the packer writes. The test checks that.

A shard on the wire:

| Field | Bytes |
|---|---|
| magic `SHR1` | 4 |
| index, little-endian | 2 |
| k, little-endian | 2 |
| m, little-endian | 2 |
| shard length, little-endian | 4 |
| gzip length, little-endian | 4 |
| raw length, little-endian | 4 |
| SHA-256 of the gzip member | 32 |
| SHA-256 of the raw file | 32 |
| shard body | shard length |

k shards hold the gzip member, split in order, last shard padded with zero bytes. m shards are parity. Any k of the k+m shards are enough. The header sits outside the Reed-Solomon body so a found shard still says which index it is.

Recovery fails closed. If the gzip hash or the raw hash does not match, the function returns an error and does not write a “restored” file.

### Build

```
cargo build --release --manifest-path chain/Cargo.toml
cargo run --manifest-path chain/Cargo.toml -- pack chain/SOURCE.md chain/shards 4 4
cargo run --manifest-path chain/Cargo.toml -- recover chain/shards /tmp/restored.md
```

Delete any m files in `chain/shards` first if you want to see a loss. Four data shards and four parity shards means any four losses, including the largest body, still recover. The unit test does that.

## Layer 1 — hello world, assembly

This is the first program after the bytes are back. It is Linux x86-64, AT&T syntax, and it uses the `write` and `exit` syscalls directly. No libc.

The file on disk is `chain/layer1.s`. The test assembles it with `gcc -nostdlib -static` and expects the twelve bytes `hello world\n`.

```
.global _start
.text
_start:
    mov $1, %rax
    mov $1, %rdi
    lea msg(%rip), %rsi
    mov $msglen, %rdx
    syscall
    mov $60, %rax
    xor %rdi, %rdi
    syscall
msg:
    .ascii "hello world\n"
.equ msglen, . - msg
```

## Layer 2 — the same line in Rust

Once a compiler runs, this is enough. It is not a second recovery system.

```
fn main() {
    print!("hello world\n");
}
```

Save it as `hello.rs` and run `rustc hello.rs && ./hello`.

## Layer 3 — what the later layers are for

Later layers are more source, written the same way: a file, a hash, a shard. They do not get a new compressor and they do not get a new chain. The regtest script puts each shard in its own OP_RETURN output, mines those transactions with Bitcoin Core v31.0 in regtest, reads the scripts back out of the block, and only then calls recover.

Regtest is a real `bitcoind`. It is not mainnet, and it is not a copy of someone else’s blocks. The chain starts at the regtest genesis this process creates.
