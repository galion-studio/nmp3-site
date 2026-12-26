# Recovery

PAR1 is the XOR of the chunk bytes.

PAR2 weights each chunk in GF(2^8).

One missing chunk rebuilds from PAR1.

Two missing chunks rebuild from PAR1 and PAR2.

Each parity block begins with an 8-byte header.
