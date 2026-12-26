use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use reed_solomon_erasure::galois_8::ReedSolomon;
use sha2::{Digest, Sha256};
use std::io::{Read, Write};

pub const MAGIC: &[u8; 4] = b"SHR1";
const HEADER_LEN: usize = 4 + 2 + 2 + 2 + 4 + 4 + 4 + 32 + 32;

/// Largest raw payload, in bytes, that fit in one standard witness transaction
/// (weight 400000). `witness_txs` only counts how many such transactions a file
/// needs. It does not compress or shrink the file.
pub const WITNESS_PAYLOAD: u64 = 397_333;

pub fn witness_txs(bytes: u64) -> u64 {
    if bytes == 0 {
        0
    } else {
        bytes.div_ceil(WITNESS_PAYLOAD)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Shard {
    pub index: u16,
    pub k: u16,
    pub m: u16,
    pub shard_len: u32,
    pub gzip_len: u32,
    pub raw_len: u32,
    pub gzip_sha: [u8; 32],
    pub raw_sha: [u8; 32],
    pub body: Vec<u8>,
}

pub fn sha256(bytes: &[u8]) -> [u8; 32] {
    let digest = Sha256::digest(bytes);
    let mut out = [0u8; 32];
    out.copy_from_slice(&digest);
    out
}

pub fn merkle_root(leaves: &[[u8; 32]]) -> Result<[u8; 32], String> {
    if leaves.is_empty() {
        return Err("no leaves".into());
    }
    let mut level = leaves.to_vec();
    while level.len() > 1 {
        let mut next = Vec::with_capacity(level.len().div_ceil(2));
        let mut i = 0;
        while i < level.len() {
            if i + 1 < level.len() {
                let mut cat = [0u8; 64];
                cat[..32].copy_from_slice(&level[i]);
                cat[32..].copy_from_slice(&level[i + 1]);
                next.push(sha256(&cat));
            } else {
                next.push(level[i]);
            }
            i += 2;
        }
        level = next;
    }
    Ok(level[0])
}

pub fn gzip_bytes(raw: &[u8]) -> Vec<u8> {
    let mut enc = GzEncoder::new(Vec::new(), Compression::new(9));
    enc.write_all(raw).expect("gzip write");
    enc.finish().expect("gzip finish")
}

pub fn gunzip_bytes(gz: &[u8]) -> Result<Vec<u8>, String> {
    let mut dec = GzDecoder::new(gz);
    let mut out = Vec::new();
    dec.read_to_end(&mut out).map_err(|e| e.to_string())?;
    Ok(out)
}

pub fn pack(raw: &[u8], k: usize, m: usize) -> Result<Vec<Shard>, String> {
    if k == 0 || m == 0 || k > 255 || m > 255 || k + m > 256 {
        return Err("k and m must be 1..=255 and k+m <= 256".into());
    }
    let gz = gzip_bytes(raw);
    let shard_len = gz.len().div_ceil(k).max(1);
    let mut parts: Vec<Vec<u8>> = vec![vec![0u8; shard_len]; k + m];
    for (i, chunk) in gz.chunks(shard_len).enumerate() {
        parts[i][..chunk.len()].copy_from_slice(chunk);
    }
    {
        let mut refs: Vec<&mut [u8]> = parts.iter_mut().map(|p| p.as_mut_slice()).collect();
        let rs = ReedSolomon::new(k, m).map_err(|e| e.to_string())?;
        rs.encode(&mut refs).map_err(|e| e.to_string())?;
    }
    let gzip_sha = sha256(&gz);
    let raw_sha = sha256(raw);
    let shards = parts
        .into_iter()
        .enumerate()
        .map(|(i, body)| Shard {
            index: i as u16,
            k: k as u16,
            m: m as u16,
            shard_len: shard_len as u32,
            gzip_len: gz.len() as u32,
            raw_len: raw.len() as u32,
            gzip_sha,
            raw_sha,
            body,
        })
        .collect();
    Ok(shards)
}

pub fn encode_shard(shard: &Shard) -> Vec<u8> {
    let mut out = Vec::with_capacity(HEADER_LEN + shard.body.len());
    out.extend_from_slice(MAGIC);
    out.extend_from_slice(&shard.index.to_le_bytes());
    out.extend_from_slice(&shard.k.to_le_bytes());
    out.extend_from_slice(&shard.m.to_le_bytes());
    out.extend_from_slice(&shard.shard_len.to_le_bytes());
    out.extend_from_slice(&shard.gzip_len.to_le_bytes());
    out.extend_from_slice(&shard.raw_len.to_le_bytes());
    out.extend_from_slice(&shard.gzip_sha);
    out.extend_from_slice(&shard.raw_sha);
    out.extend_from_slice(&shard.body);
    out
}

pub fn decode_shard(bytes: &[u8]) -> Result<Shard, String> {
    if bytes.len() < HEADER_LEN || &bytes[0..4] != MAGIC {
        return Err("not an SHR1 shard".into());
    }
    let index = u16::from_le_bytes(bytes[4..6].try_into().unwrap());
    let k = u16::from_le_bytes(bytes[6..8].try_into().unwrap());
    let m = u16::from_le_bytes(bytes[8..10].try_into().unwrap());
    let shard_len = u32::from_le_bytes(bytes[10..14].try_into().unwrap());
    let gzip_len = u32::from_le_bytes(bytes[14..18].try_into().unwrap());
    let raw_len = u32::from_le_bytes(bytes[18..22].try_into().unwrap());
    let mut gzip_sha = [0u8; 32];
    let mut raw_sha = [0u8; 32];
    gzip_sha.copy_from_slice(&bytes[22..54]);
    raw_sha.copy_from_slice(&bytes[54..86]);
    let body = bytes[86..].to_vec();
    if body.len() != shard_len as usize {
        return Err(format!("body {} != shard_len {shard_len}", body.len()));
    }
    Ok(Shard {
        index,
        k,
        m,
        shard_len,
        gzip_len,
        raw_len,
        gzip_sha,
        raw_sha,
        body,
    })
}

pub fn recover(shards: &[Shard]) -> Result<Vec<u8>, String> {
    if shards.is_empty() {
        return Err("no shards".into());
    }
    let k = shards[0].k as usize;
    let m = shards[0].m as usize;
    let shard_len = shards[0].shard_len as usize;
    let gzip_len = shards[0].gzip_len as usize;
    let raw_len = shards[0].raw_len as usize;
    let gzip_sha = shards[0].gzip_sha;
    let raw_sha = shards[0].raw_sha;
    if shards.len() < k {
        return Err(format!("have {} shards, need {k}", shards.len()));
    }
    for s in shards {
        if s.k as usize != k || s.m as usize != m || s.shard_len as usize != shard_len {
            return Err("shard headers disagree".into());
        }
        if s.gzip_sha != gzip_sha || s.raw_sha != raw_sha {
            return Err("shard hashes disagree".into());
        }
        if s.index as usize >= k + m {
            return Err("shard index out of range".into());
        }
    }
    let mut slots: Vec<Option<Vec<u8>>> = vec![None; k + m];
    for s in shards {
        slots[s.index as usize] = Some(s.body.clone());
    }
    let present = slots.iter().filter(|s| s.is_some()).count();
    if present < k {
        return Err(format!("have {present} distinct shards, need {k}"));
    }
    let rs = ReedSolomon::new(k, m).map_err(|e| e.to_string())?;
    rs.reconstruct(&mut slots).map_err(|e| e.to_string())?;
    let mut gz = Vec::with_capacity(gzip_len);
    for slot in slots.iter().take(k) {
        let body = slot.as_ref().ok_or("reconstruct left a data shard empty")?;
        gz.extend_from_slice(body);
    }
    gz.truncate(gzip_len);
    if sha256(&gz) != gzip_sha {
        return Err("gzip sha256 mismatch after reconstruct".into());
    }
    let raw = gunzip_bytes(&gz)?;
    if raw.len() != raw_len {
        return Err(format!("raw length {} != {raw_len}", raw.len()));
    }
    if sha256(&raw) != raw_sha {
        return Err("raw sha256 mismatch".into());
    }
    Ok(raw)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn witness_txs_counts_standard_payloads() {
        assert_eq!(witness_txs(0), 0);
        assert_eq!(witness_txs(1), 1);
        assert_eq!(witness_txs(397_333), 1);
        assert_eq!(witness_txs(397_334), 2);
        assert_eq!(witness_txs(2_097_152), 6);
    }

    #[test]
    fn round_trip_and_lose_the_largest_plus_more() {
        let raw = b"hello world\nfrom the first layer\n".repeat(50);
        let k = 4;
        let m = 4;
        let shards = pack(raw.as_slice(), k, m).unwrap();
        assert_eq!(shards.len(), k + m);
        let mut kept: Vec<Shard> = shards.clone();
        let biggest = kept
            .iter()
            .enumerate()
            .max_by_key(|(_, s)| s.body.iter().filter(|b| **b != 0).count())
            .unwrap()
            .0;
        kept.remove(biggest);
        kept.truncate(k);
        let back = recover(&kept).unwrap();
        assert_eq!(back, raw.as_slice());
    }

    #[test]
    fn every_loss_pattern_up_to_parity() {
        let raw = b"abcdefghijklmnopqrstuvwxyz".repeat(20);
        let k = 4;
        let m = 2;
        let shards = pack(raw.as_slice(), k, m).unwrap();
        let n = k + m;
        for drop_a in 0..n {
            for drop_b in (drop_a + 1)..n {
                let kept: Vec<Shard> = shards
                    .iter()
                    .filter(|s| s.index as usize != drop_a && s.index as usize != drop_b)
                    .cloned()
                    .collect();
                let back = recover(&kept).unwrap();
                assert_eq!(back, raw.as_slice());
            }
        }
    }

    #[test]
    fn merkle_pairs_two_leaves_and_promotes_an_odd_one() {
        let a = sha256(b"a");
        let b = sha256(b"b");
        let c = sha256(b"c");
        let mut cat = [0u8; 64];
        cat[..32].copy_from_slice(&a);
        cat[32..].copy_from_slice(&b);
        assert_eq!(merkle_root(&[a, b]).unwrap(), sha256(&cat));
        let left = sha256(&cat);
        let mut top = [0u8; 64];
        top[..32].copy_from_slice(&left);
        top[32..].copy_from_slice(&c);
        assert_eq!(merkle_root(&[a, b, c]).unwrap(), sha256(&top));
    }

    #[test]
    fn wire_format_round_trip() {
        let raw = b"wire";
        let shards = pack(raw, 2, 1).unwrap();
        let decoded: Vec<Shard> = shards.iter().map(|s| decode_shard(&encode_shard(s)).unwrap()).collect();
        assert_eq!(recover(&decoded[1..]).unwrap(), raw);
    }

    #[test]
    fn system_gzip_reads_our_member() {
        let gz = gzip_bytes(b"hello world\n");
        let path = std::env::temp_dir().join("heart-gzip-check.gz");
        std::fs::write(&path, &gz).unwrap();
        let out = std::process::Command::new("gzip")
            .args(["-dc", path.to_str().unwrap()])
            .output()
            .unwrap();
        assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
        assert_eq!(out.stdout, b"hello world\n");
    }

    #[test]
    fn layer1_assembly_runs() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
        let src = dir.join("layer1.s");
        let text = std::fs::read_to_string(&src).unwrap();
        let doc = std::fs::read_to_string(dir.join("SOURCE.md")).unwrap();
        assert!(doc.contains(".ascii \"hello world\\n\""), "SOURCE.md drifted from layer1.s");
        assert!(text.contains(".ascii \"hello world\\n\""));
        let bin = std::env::temp_dir().join("heart-layer1");
        let cc = std::process::Command::new("gcc")
            .args(["-nostdlib", "-static", "-o"])
            .arg(&bin)
            .arg(&src)
            .output()
            .unwrap();
        assert!(cc.status.success(), "{}", String::from_utf8_lossy(&cc.stderr));
        let run = std::process::Command::new(&bin).output().unwrap();
        assert!(run.status.success());
        assert_eq!(run.stdout, b"hello world\n");
    }

    #[test]
    fn lattice_xor_runs() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
        let src = dir.join("lattice.s");
        let bin = std::env::temp_dir().join("heart-lattice");
        let cc = std::process::Command::new("gcc")
            .args(["-nostdlib", "-static", "-o"])
            .arg(&bin)
            .arg(&src)
            .output()
            .unwrap();
        assert!(cc.status.success(), "{}", String::from_utf8_lossy(&cc.stderr));
        let run = std::process::Command::new(&bin).output().unwrap();
        assert!(run.status.success(), "{}", String::from_utf8_lossy(&run.stderr));
        let mut expect = String::new();
        for i in 0..36u8 {
            expect.push_str(&format!("{:02x}", i ^ 0xA5));
        }
        expect.push('\n');
        assert_eq!(String::from_utf8(run.stdout).unwrap(), expect);
    }

    #[test]
    fn cube_xor_runs_the_full_lattice_loop() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
        let bin = std::env::temp_dir().join("heart-cubexor");
        let cc = std::process::Command::new("gcc")
            .args(["-nostdlib", "-static", "-o"])
            .arg(&bin)
            .arg(dir.join("cubexor.s"))
            .output()
            .unwrap();
        assert!(cc.status.success(), "{}", String::from_utf8_lossy(&cc.stderr));
        let n = 16_777_216usize;
        let src = std::env::temp_dir().join("heart-cubexor-in.bin");
        let dst = std::env::temp_dir().join("heart-cubexor-out.bin");
        let input: Vec<u8> = (0..n).map(|i| (i as u8).wrapping_mul(3).wrapping_add(1)).collect();
        std::fs::write(&src, &input).unwrap();
        let run = std::process::Command::new(&bin).arg(&src).arg(&dst).output().unwrap();
        assert!(run.status.success(), "{}", String::from_utf8_lossy(&run.stderr));
        let got = std::fs::read(&dst).unwrap();
        assert_eq!(got.len(), n);
        assert!(got.iter().zip(input.iter()).all(|(g, a)| *g == a ^ 0xA5));
    }

    #[test]
    fn example_shard_is_the_lattice_map() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("examples");
        let head = std::fs::read(dir.join("shard-000.bin")).unwrap();
        assert_eq!(&head[..4], b"SHR1");
        assert_eq!(head.len(), 101);
        let shard = decode_shard(&head).unwrap();
        assert_eq!(shard.index, 0);
        assert_eq!(shard.k, 4);
        assert_eq!(shard.m, 4);
        assert_eq!(shard.shard_len, 15);
        assert_eq!(shard.gzip_len, 59);
        assert_eq!(shard.raw_len, 36);
        let mut kept = Vec::new();
        for index in 4..8 {
            let bytes = std::fs::read(dir.join(format!("shard-{index:03}.bin"))).unwrap();
            kept.push(decode_shard(&bytes).unwrap());
        }
        let raw = recover(&kept).unwrap();
        let expect: Vec<u8> = (0..36).map(|i| i ^ 0xA5).collect();
        assert_eq!(raw, expect);
    }

    #[test]
    fn shr1_header_reader_runs() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
        let bin = std::env::temp_dir().join("heart-shr1dump");
        let cc = std::process::Command::new("gcc")
            .args(["-nostdlib", "-static", "-o"])
            .arg(&bin)
            .arg(dir.join("shr1dump.s"))
            .output()
            .unwrap();
        assert!(cc.status.success(), "{}", String::from_utf8_lossy(&cc.stderr));
        let shard = std::fs::read(dir.join("examples/shard-000.bin")).unwrap();
        let mut child = std::process::Command::new(&bin)
            .stdin(std::process::Stdio::piped())
            .stdout(std::process::Stdio::piped())
            .spawn()
            .unwrap();
        use std::io::Write;
        child.stdin.take().unwrap().write_all(&shard).unwrap();
        let run = child.wait_with_output().unwrap();
        assert!(run.status.success());
        assert_eq!(run.stdout, b"0\n4\n4\n15\n59\n36\n");
    }

    #[test]
    fn layer3_header_reader_runs() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
        let src = dir.join("layer3.rs");
        let bin = std::env::temp_dir().join("heart-layer3-test");
        let cc = std::process::Command::new("rustc")
            .args(["--edition", "2024", "-o"])
            .arg(&bin)
            .arg(&src)
            .output()
            .unwrap();
        assert!(cc.status.success(), "{}", String::from_utf8_lossy(&cc.stderr));
        let shards = pack(b"layer3", 2, 1).unwrap();
        let shard = shards.iter().find(|s| s.index == 1).unwrap();
        let encoded = encode_shard(shard);
        let mut child = std::process::Command::new(&bin)
            .stdin(std::process::Stdio::piped())
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped())
            .spawn()
            .unwrap();
        {
            let mut stdin = child.stdin.take().unwrap();
            std::io::Write::write_all(&mut stdin, &encoded).unwrap();
        }
        let out = child.wait_with_output().unwrap();
        assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
        let text = String::from_utf8(out.stdout).unwrap();
        assert!(text.contains(&shard.index.to_string()), "{text}");
        assert!(text.contains(&format!("k={}", shard.k)), "{text}");
        assert!(text.contains(&format!("m={}", shard.m)), "{text}");
        assert!(text.contains(&format!("shard_len={}", shard.shard_len)), "{text}");
    }
}
