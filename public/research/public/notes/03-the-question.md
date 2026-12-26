# From the first question

The work started as a storage question, not as a picture.

How much of a message can one Bitcoin transaction carry, if the point is to keep a small archive that can be read later? The first picture of that archive was a model, or a code library, cut into packets, with a program in the packets that puts the file back.

## What was measured

Before a package format existed, one witness spend was measured. Bitcoin Core 31.0.0. Regtest. Standardness left on. No mainnet peer. Not broadcast.

The tapscript is OP_0 OP_IF, the payload in pushes of at most 520 bytes, then OP_ENDIF OP_1. The witness is that script and a 33-byte control block. The count is the raw bytes inside the pushes, not the weight and not the transaction size.

397,333 bytes were accepted. Weight 400,000. Virtual size 100,000. The next byte, 397,334, was rejected with tx-size. A 32-byte payload had already been accepted, so the script path was real.

OP_RETURN is a different construction and a smaller one. This number does not replace it.

## What was asked, and was not built

The next questions asked for more than a measurement.

- Put the model weights in the chain. An uncompressed model does not fit in 397,333 bytes, and it does not fit in the later 2 MiB catalog.
- Survive a missing packet, including the largest one. The wish was erasure coding strong enough that any big hole could be filled. What was built is two parity blocks, not a code that restores an arbitrary number of losses.
- Hide a decryption program in the same packets, and still keep 2 MB of compressed data. The catalog can hold a file only when the gzip, the chunk table, and both parity blocks fit in 2,097,152 bytes. The program that reads it is this software. It is not stuffed into the witness measurement.
- Treat 200 GB as already inside 2 MB, by mashing the file into noise and inventing the rest from a seed. A seed invents bytes. It does not return bytes it was never given. Splitting one bit into a superposition is not an operation this program performs, and it is not a way to store two values in one bit.
- Call a generated span a stored file. On Field, the 200 GB span is produced by the map. Change the map and byte 0 changes, and the last byte changes. Nothing of that size is allocated.

## The comparison that was kept

.kkrieger is 97,280 bytes. Its authors say a conventional store of that game would be about 200 to 300 MB, because a texture there is a creation history, not a grid of pixels. The source named in the program is the jaromil/kkrieger-werkkzeug3 README, read 21 Dec 2026.

That is a recipe for one baked world. It is not a compressor that accepts an arbitrary 200 GB file and returns it from 97 KB. The package here follows that distinction. A recipe can be small. A file that does not gzip into the budget is refused.

## What survived

- The witness ceiling is 397,333 bytes for one standard spend of this shape.
- The catalog ceiling is 2,097,152 bytes, and only for a gzip that fits.
- The block on Field is the address of the pad and the drawing. It is not a hidden copy of a larger file.
- One missing chunk can be rebuilt. Two missing bytes can be fixed. A third missing chunk cannot.
