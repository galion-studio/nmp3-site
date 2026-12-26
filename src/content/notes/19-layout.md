# Layout

The package begins with the 4-byte magic NMPK.

The header is 84 bytes.

Each chunk record is 8 bytes.

The gzip body follows the chunk table.

PAR1 follows the body. PAR2 follows PAR1.

Each parity block begins with an 8-byte header.

A witness payload is 397,333 bytes.

A package of 2,097,152 bytes takes 6 witness transactions.
