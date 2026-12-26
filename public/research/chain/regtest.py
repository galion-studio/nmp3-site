#!/usr/bin/env python3
"""Put SHR1 shards in a real Bitcoin Core v31 regtest chain and read them back.

Regtest is bitcoind's own chain. It is not mainnet.
"""

import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

BITCOIN = Path("/tmp/btc/bitcoin-31.0/bin")
DATADIR = Path("/tmp/btc-regtest")
CHAIN = Path("/workspace/chain")
BIN = CHAIN / "target" / "debug" / "heart-chain"
SHARDS = CHAIN / "shards"
BACK = Path("/tmp/heart-from-chain")
RESTORED = Path("/tmp/heart-restored.md")


def cli(*args: str, check: bool = True) -> subprocess.CompletedProcess:
    cmd = [str(BITCOIN / "bitcoin-cli"), "-regtest", f"-datadir={DATADIR}"]
    stdin = None
    if len(args) > 1:
        cmd.append("-stdin")
        stdin = "\n".join(args[1:]) + "\n"
        cmd.append(args[0])
    else:
        cmd.append(args[0])
    return subprocess.run(cmd, check=check, text=True, capture_output=True, input=stdin)


def start() -> subprocess.Popen:
    if DATADIR.exists():
        shutil.rmtree(DATADIR)
    DATADIR.mkdir(parents=True)
    proc = subprocess.Popen(
        [
            str(BITCOIN / "bitcoind"),
            "-regtest",
            f"-datadir={DATADIR}",
            "-port=18444",
            "-rpcport=18443",
            "-fallbackfee=0.0002",
            "-listen=0",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(60):
        probe = cli("getblockcount", check=False)
        if probe.returncode == 0:
            return proc
        if proc.poll() is not None:
            raise SystemExit(f"bitcoind exited\n{proc.stdout.read() if proc.stdout else ''}")
        time.sleep(0.25)
    raise SystemExit("bitcoind did not answer RPC")


def stop(proc: subprocess.Popen) -> None:
    cli("stop", check=False)
    try:
        proc.wait(timeout=20)
    except subprocess.TimeoutExpired:
        proc.kill()


def accept_size(n: int) -> tuple[bool, str]:
    raw = cli("createrawtransaction", "[]", json.dumps([{"data": "00" * n}])).stdout.strip()
    funded = cli("fundrawtransaction", raw, check=False)
    if funded.returncode != 0:
        return False, funded.stderr.strip() or funded.stdout.strip()
    hex_tx = json.loads(funded.stdout)["hex"]
    signed = json.loads(cli("signrawtransactionwithwallet", hex_tx).stdout)
    if not signed.get("complete"):
        return False, "sign incomplete"
    accepted = json.loads(cli("testmempoolaccept", json.dumps([signed["hex"]])).stdout)[0]
    if not accepted.get("allowed"):
        return False, str(accepted.get("reject-reason"))
    decoded = json.loads(cli("decoderawtransaction", signed["hex"]).stdout)
    return True, f"weight={decoded['weight']} vsize={decoded['vsize']}"


def largest_op_return() -> tuple[int, str]:
    lo, hi = 0, 100_000
    best = 0
    detail = ""
    while lo <= hi:
        mid = (lo + hi) // 2
        ok, info = accept_size(mid)
        if ok:
            best, detail = mid, info
            lo = mid + 1
        else:
            hi = mid - 1
    return best, detail


def payload_from_script(script_hex: str) -> bytes | None:
    raw = bytes.fromhex(script_hex)
    if not raw or raw[0] != 0x6A:
        return None
    i = 1
    out = bytearray()
    while i < len(raw):
        op = raw[i]
        i += 1
        if op == 0:
            continue
        if op < 0x4C:
            n = op
        elif op == 0x4C:
            n = raw[i]
            i += 1
        elif op == 0x4D:
            n = int.from_bytes(raw[i : i + 2], "little")
            i += 2
        elif op == 0x4E:
            n = int.from_bytes(raw[i : i + 4], "little")
            i += 4
        else:
            return None
        out += raw[i : i + n]
        i += n
    return bytes(out)


def mine_shard(payload: bytes) -> str:
    raw = cli("createrawtransaction", "[]", json.dumps([{"data": payload.hex()}])).stdout.strip()
    funded = cli("fundrawtransaction", raw)
    hex_tx = json.loads(funded.stdout)["hex"]
    signed = json.loads(cli("signrawtransactionwithwallet", hex_tx).stdout)
    txid = cli("sendrawtransaction", signed["hex"]).stdout.strip()
    return txid


def main() -> None:
    proc = start()
    try:
        cli("createwallet", "heart")
        addr = cli("getnewaddress").stdout.strip()
        cli("generatetoaddress", "101", addr)
        print("bitcoind", cli("getnetworkinfo").stdout.split('"subversion":')[1].split(",")[0].strip())
        print("blocks", cli("getblockcount").stdout.strip())
        size, detail = largest_op_return()
        print(f"largest accepted OP_RETURN payload: {size} bytes ({detail})")

        pack = subprocess.run(
            [str(BIN), "pack", str(CHAIN / "SOURCE.md"), str(SHARDS), "4", "4"],
            check=True,
            text=True,
            capture_output=True,
        )
        print(pack.stdout.strip())
        files = sorted(SHARDS.glob("shard-*.bin"))
        txids = []
        for path in files:
            txids.append(mine_shard(path.read_bytes()))
        cli("generatetoaddress", "1", addr)
        tip = cli("getbestblockhash").stdout.strip()
        block = json.loads(cli("getblock", tip, "2").stdout)
        found = []
        for tx in block["tx"]:
            for vout in tx["vout"]:
                script = vout["scriptPubKey"]
                if script.get("type") == "nulldata":
                    blob = payload_from_script(script["hex"])
                    if blob and blob.startswith(b"SHR1"):
                        found.append(blob)
        if len(found) != len(files):
            raise SystemExit(f"block held {len(found)} data outputs, sent {len(files)}")
        if BACK.exists():
            shutil.rmtree(BACK)
        BACK.mkdir()
        for blob in found:
            # index is the u16 at bytes 4..6
            index = int.from_bytes(blob[4:6], "little")
            (BACK / f"shard-{index:03}.bin").write_bytes(blob)
        drop = sorted(BACK.glob("shard-*.bin"))[:4]
        for path in drop:
            path.unlink()
        print("dropped the four data shards, kept parity only:", ", ".join(p.name for p in drop))
        rec = subprocess.run(
            [str(BIN), "recover", str(BACK), str(RESTORED)],
            check=True,
            text=True,
            capture_output=True,
        )
        print(rec.stdout.strip())
        original = (CHAIN / "SOURCE.md").read_bytes()
        restored = RESTORED.read_bytes()
        if original != restored:
            raise SystemExit("restored markdown does not match SOURCE.md")
        print(f"match: {len(restored)} bytes, tip {tip}, txs {len(txids)}")
    finally:
        stop(proc)


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        sys.stderr.write(exc.stderr or exc.stdout or str(exc))
        sys.exit(1)
