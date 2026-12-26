# Point 0. The witness

The project started from one question: how much data can one Bitcoin transaction carry, if the goal is to keep a small high-value archive on the chain.

The measurement that exists is a witness payload, not a guess.

## The run

Date of the run: 2026-12-21.

Bitcoin Core subversion `/Satoshi:31.0.0/`. Regtest. Fresh datadir. Standardness left on (`-acceptnonstdtxn` default 0).

No mainnet peer was contacted. The transaction was not broadcast.

Construction: one P2TR script-path input. Tapscript is `OP_0 OP_IF`, then the payload in pushes of at most 520 bytes, then `OP_ENDIF OP_1`. Witness is that script plus a 33-byte control block.

Payload size counts only the raw bytes inside the pushes.

A 32-byte payload was accepted first (weight 403, vsize 101) so the script path validates.

Accepted: 100000, 200000, 300000, 350000, 390000, and 397333 bytes.

397333 bytes: weight 400000, vsize 100000, allowed. txid `140f2616f9463b1dfc6a6dc0408be14fcb97df142e77e77510ebae436021f3a4`.

397334 bytes: rejected, reason `tx-size`, weight 400001.

This does not replace the separate OP_RETURN measurement. OP_RETURN is smaller and is a different construction.

One standard witness spend held 397,333 bytes and the next byte did not.

## What this is not

- It is not a place to put an uncompressed model.
- It is not 2 MB. The later package ceiling of 2,097,152 bytes is a catalog rule, not this measurement.
- Several of these transactions would be needed to hold a larger archive, and each one costs a real chain fee. No fee was paid here because nothing was broadcast.
