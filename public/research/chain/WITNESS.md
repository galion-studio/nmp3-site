# Witness payload

Date of the run: 2026-12-21. Machine: this workspace. No mainnet peer was contacted.

`bitcoind` subversion: `/Satoshi:31.0.0/`. Regtest, fresh datadir `/tmp/btc-witness-regtest`, `-port=18446`, `-rpcport=18445`. `-acceptnonstdtxn` was left at its default of 0, so standardness was on. Wallet name `witness`. `generatetoaddress 101` ran before any spend. Every candidate was checked with `testmempoolaccept` and `decoderawtransaction`. None of these transactions was broadcast.

Construction that validated: one P2TR script-path input. The tapscript is `OP_0 OP_IF` plus the payload in pushes of at most 520 bytes, then `OP_ENDIF OP_1`. The witness is that script and a 33-byte control block. Payload size is only the raw bytes inside the pushes. A 32-byte payload was accepted first (weight 403, vsize 101, txid `ea54d1f51aaa38898cc0ee981ba9046dd930a7738ed6ec032097a0f7790d4a34`) so the script path actually validates.

| payload bytes | allowed | reject reason | weight | vsize | txid |
|---:|:---:|:---|---:|---:|:---|
| 100000 | true | | 100952 | 25238 | `5a154b25c36f006eadf011cbbf95fc97e060c57852f3c6c345a91ae0ddb54a2d` |
| 200000 | true | | 201529 | 50383 | `0eef486f7d33a999489d27d1065b2f32663a9821e61db80dbdf847aa426ebf23` |
| 300000 | true | | 302105 | 75527 | `bb78c5e722e1a18c45543186b90a9ad9697e4576f750bf5281f3146549a5403a` |
| 350000 | true | | 352394 | 88099 | `90ac40f138a5b043d95ae3b8248efbe60a7b6eeda7c04f57b4d003dd8d1fa3c4` |
| 390000 | true | | 392624 | 98156 | `d576ab5a7ca3087daab11eda6ebf7ba163f4281f76e413935a5d03bb2bb06f83` |
| 397333 | true | | 400000 | 100000 | `140f2616f9463b1dfc6a6dc0408be14fcb97df142e77e77510ebae436021f3a4` |
| 397334 | false | tx-size | 400001 | 100001 | `76299437b8e967ca9e4cbcbfdda5fe7312a7be8c20baeba07d854a1d7409159a` |

The five coarse sizes were all allowed. The same spend, with the payload grown until `decoderawtransaction` weight was 400000 and then one byte more, was submitted once each. 397333 was allowed. 397334 was rejected with `tx-size`.

Best allowed payload: 397333 bytes, weight 400000, vsize 100000. Not broadcast. txid `140f2616f9463b1dfc6a6dc0408be14fcb97df142e77e77510ebae436021f3a4`.

This does not replace the OP_RETURN measurement.
