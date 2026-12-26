# Split

A witness payload is 397,333 bytes.

A package of 2,097,152 bytes takes 6 payloads.

Five payloads are 1,986,665 bytes.

The sixth payload is 110,487 bytes.

5 × 397,333 + 110,487 = 2,097,152.

A buffer one byte past one payload splits into two pieces. Joining those pieces returns the same bytes.

The measured package of 331,287 bytes is one payload.
