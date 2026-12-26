import { createFileRoute } from "@tanstack/react-router";
import { ViewSwitch } from "@/components/ViewSwitch";
import { chainPlan, WITNESS_PAYLOAD, HEART_BYTES } from "@/lib/noisemap";

export const Route = createFileRoute("/chain")({ component: ChainPage });

const WITNESS: { label: string; value: string }[] = [
  { label: "Node", value: "bitcoind v31.0.0, regtest, standardness on" },
  { label: "Check", value: "testmempoolaccept only. Not broadcast." },
  { label: "Best allowed payload", value: "397,333 bytes" },
  { label: "Weight", value: "400,000" },
  { label: "vsize", value: "100,000" },
  { label: "Next byte", value: "397,334 rejected, tx-size, weight 400,001" },
  {
    label: "Txid",
    value: "140f2616f9463b1dfc6a6dc0408be14fcb97df142e77e77510ebae436021f3a4",
  },
];

const FACTS: { label: string; value: string }[] = [
  { label: "Node", value: "bitcoind v31.0.0, regtest, not mainnet" },
  { label: "Largest accepted OP_RETURN", value: "99,859 bytes" },
  { label: "Weight", value: "399,997" },
  { label: "vsize", value: "100,000" },
  { label: "SOURCE.md", value: "5,502 bytes" },
  { label: "Shards", value: "8 shards, k=4 m=4" },
  { label: "Shard body", value: "625 bytes" },
  { label: "Recovery", value: "Dropped data shards 0–3. Recovered from parity only. Byte match." },
  {
    label: "Tip",
    value: "0f711098b4243e23409ea96eeac9e71f6f70b5ad5c1d5a89eff99f08c5b5f905",
  },
  { label: "Witness payload", value: `${WITNESS_PAYLOAD.toLocaleString("en-US")} bytes` },
  { label: "SOURCE.md witness txs", value: `${chainPlan(5502n).txs.toString()} tx` },
  { label: "2 MB heart witness txs", value: `${chainPlan(BigInt(HEART_BYTES)).txs.toString()} txs` },
  { label: "Repeating 30 MB file", value: "31,457,280 raw, gzip 91,632, 2 chunks. The package fits in one witness transaction when it is under 397,333 bytes." },
  { label: "Package witness txs", value: "1 tx when the package is under 397,333 bytes" },
  { label: "Missing chunk", value: "One or two chunks can be rebuilt from PAR1 and PAR2. A third missing chunk cannot." },
];

function ChainPage() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">REGTEST · PARITY ONLY</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Byte match from parity</h1>
        <p className="mt-2 max-w-2xl text-muted">
          The ladder is 44 bytes plus 32 bytes a record. 1184 records are 37932 bytes. It is an address, not a stored file.
        </p>
        <p className="mt-2 max-w-2xl text-muted">
          SOURCE.md came back 5,502 bytes, byte for byte, after data shards 0–3 were dropped. Only the parity shards
          were used. Witness payload accepted on this node: 397,333 bytes. The next byte was rejected. This proves
          shard recovery on regtest. It does not prove the hexagon.
        </p>
        <p className="mt-2 max-w-2xl text-muted">
          The parity code is in the public archive on <a href="/open" className="font-semibold text-brass">Open</a>. One missing chunk can be rebuilt. A third missing chunk cannot. The license is MIT.
        </p>
      </header>

      <section className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Measured regtest recovery</caption>
          <tbody>
            {FACTS.map((row) => (
              <tr key={row.label} className="border-b border-line last:border-b-0">
                <th
                  scope="row"
                  className="block px-4 pt-3 text-left font-normal text-muted sm:table-cell sm:w-2/5 sm:py-3 sm:align-top"
                >
                  {row.label}
                </th>
                <td className="block px-4 pb-3 font-mono break-all sm:table-cell sm:py-3">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="mt-3 text-sm text-muted">
        The count is how many 397,333-byte witness payloads the bytes fill. It does not shrink the file. A 200 GB file does not fit in the 2 MB heart.
      </p>
      <p className="mt-3 text-sm text-muted">
        A package of 2,097,152 bytes takes 6 witness transactions.
      </p>

      <p className="mt-4 rounded-card border border-line bg-surface px-4 py-3 text-sm">
        An earlier block did not hold a 2,097,152 byte OP_RETURN payload. 22 transactions of the 399,997-weight shape
        would weigh 8,799,934, more than two blocks of 4,000,000. A later block did count the coinbase. It held 9
        transactions with a 99,859-byte OP_RETURN each, at weight 399,949, plus a coinbase of weight 564. Block weight
        was 3,600,429. Three more of those transactions were submitted and stayed in the mempool. 399,571 weight units
        were left, and 399,949 does not fit in that remainder. The first 2,097,152 bytes of the cube were later mined
        as OP_RETURN in three blocks. Twenty-one transactions weighed 399,997. The last, 113 bytes, weighed 985. Block{" "}
        <span className="font-mono break-all">373f73660e3a21ddedd10a48e9d67c72689479d890ec5e9e8493a4b9c5ffe22a</span>{" "}
        held 10 of them at weight 3,601,846. The next two are{" "}
        <span className="font-mono break-all">1e49682c9dc1dd0eb8203f326ab4df7c5c4818168e0ea3c97388c8bcfdaec7da</span>{" "}
        at 3,600,861 and{" "}
        <span className="font-mono break-all">3f0ede6e43ad07ef215ce27a58a33d5eaaa87bf53e66f5fea7b3833017235fc4</span>{" "}
        at 1,200,879. Reading the scripts back matched those bytes.
      </p>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Focal cube, then the shard tree</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          A fully populated 256 cube is one byte per cell: 16,777,216 bytes. The inscribed sphere holds 8,783,848 of
          those cells. Stacking maps changes the byte in a cell. It does not change that count unless each map is
          stored as its own cube, which would be 134,217,728 bytes for eight cubes.
        </p>
        <p className="mt-3 text-sm">
          The cube was packed k=4 m=4. The tree root of the eight shard files is{" "}
          <span className="font-mono break-all">11cc3383ffe28ae793a0cad2bc41d04be595f8fd3c6412502be1de532782aae1</span>.
          Data shards 0–3 were deleted. <a href="/notes/17-recovery.md" className="font-semibold text-brass">Recovery</a> from the four parity shards matched all 16,777,216 bytes. The same
          bytes were then mined as 43 witness transactions in five regtest blocks, heights 145 through 149, and read
          back. The first of those blocks is{" "}
          <span className="font-mono break-all">505de3a903ea9e8e47ae83d236d7e3ee3eba5b0d03145a5a0441f555707f9de2</span>,
          weight 3,691,012. The 169 OP_RETURN transactions were not built.
        </p>
        <p className="mt-3 text-sm text-muted">
          Those bytes sit on a cubic lattice. The cell at x, y, z is byte x + y×256 + z×65,536. The beams are not
          stored. A step of 1, 256, or 65,536 reaches the neighbor. Two weight maps are combined with SSE pxor, 16
          bytes at a time. 16,777,216 divides by 16, so the full cube has no leftover byte. That loop was run on
          the cube against the byte 0xA5. Every byte matched. SHA-256 of the result is{" "}
          <span className="font-mono break-all">c1b4b6f9e501cec0329ac94fb272785973bc48133cdcde46aa67813dc3a68e49</span>.
          The sphere’s 8,783,848 cells are not a solid run, so that loop does not cover them.
        </p>
        <p className="mt-3 text-sm">
          The clean package is one 101-byte SHR1 shard of that 36-byte map.{" "}
          <a className="font-semibold text-brass underline" href="/example-shard.bin" download="example-shard.bin">
            example-shard.bin
          </a>{" "}
          is shard 0. Magic <span className="font-mono">SHR1</span>, index 0, k=4, m=4, body 15 bytes, gzip length 59,
          raw length 36. Shards 4–7 alone restore <span className="font-mono">i xor 0xA5</span> for i from 0 through 35.
          Tree root <span className="font-mono break-all">db8f378ee2ebb8fdc489c83f57e626ae4424549f92d23e75f6f1f53f2d7dd871</span>.
          Those eight files were mined in one regtest block,{" "}
          <span className="font-mono break-all">3b1199a752f99551aaabc0d079457c3598a30abaaabd1c3304c3a75b2b2ab79b</span>,
          weight 8,097. The first shard transaction weighed 937. The other seven weighed 896. After the block was
          read, shards 0–3 were deleted and the parity shards still restored the 36 bytes.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Witness payload, measured separately</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          One P2TR script-path spend. The payload sits in the witness, so those bytes cost 1 weight unit. This
          does not replace the OP_RETURN number above.
        </p>
        <div className="mt-3 overflow-hidden rounded-card border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Measured witness payload</caption>
            <tbody>
              {WITNESS.map((row) => (
                <tr key={row.label} className="border-b border-line last:border-b-0">
                  <th
                    scope="row"
                    className="block px-4 pt-3 text-left font-normal text-muted sm:table-cell sm:w-2/5 sm:py-3 sm:align-top"
                  >
                    {row.label}
                  </th>
                  <td className="block px-4 pb-3 font-mono break-all sm:table-cell sm:py-3">{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">
          Six transactions of 397,333 bytes would hold 2,383,998 bytes, which covers 2,097,152. Nine transactions of
          that measured weight, 400,000 each, were mined in one block:{" "}
          <span className="font-mono break-all">69397216514e41190ef29921c8b5af768840ff8fa8e418dc1d193359fd826734</span>.
          Block weight was 3,600,888, with a coinbase of 564. A tenth was submitted and stayed in the mempool.
          399,112 weight units were left, and 400,000 does not fit in that remainder. The first 2,097,152 bytes of
          the 256 cube were then mined in one block,{" "}
          <span className="font-mono break-all">0cef3e4e46e85c6a4ac88af356eea316c2d7c99e5c9d4055338d9efe0813e99f</span>,
          weight 2,112,387. Five payloads were 397,333 bytes and the sixth was 110,487. Reading the witness scripts
          back matched those bytes.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Four layers</h2>
        <ol className="mt-3 space-y-3">
          <li className="rounded-card border border-line bg-surface px-4 py-3">
            <p className="font-mono text-xs text-brass">Layer 0</p>
            <p className="mt-1 text-sm">
              The first layer is the hard one: how to get the bytes back when some packages are missing.
            </p>
          </li>
          <li className="rounded-card border border-line bg-surface px-4 py-3">
            <p className="font-mono text-xs text-brass">Layer 1</p>
            <p className="mt-1 text-sm">
              The first program after the bytes are back is Linux x86-64 assembly, write and exit only, and the
              test expects hello world.
            </p>
          </li>
          <li className="rounded-card border border-line bg-surface px-4 py-3">
            <p className="font-mono text-xs text-brass">Layer 2</p>
            <p className="mt-1 text-sm">
              Once a compiler runs, a Rust main that prints hello world is enough, and it is not a second
              recovery system.
            </p>
          </li>
          <li className="rounded-card border border-line bg-surface px-4 py-3">
            <p className="font-mono text-xs text-brass">Layer 3</p>
            <p className="mt-1 text-sm">
              A dependency-free reader prints index, k, m, and shard length from an SHR1 header. On the packed
              source that line is index=0 k=4 m=4 shard_len=625.
            </p>
          </li>
        </ol>
      </section>
    </main>
  );
}
