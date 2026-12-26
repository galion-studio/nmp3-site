use heart_chain::{decode_shard, encode_shard, merkle_root, pack, recover, sha256, witness_txs};
use std::env;
use std::fs;
use std::io::Write;
use std::path::Path;
use std::process::ExitCode;

fn main() -> ExitCode {
    let mut args = env::args().skip(1);
    let cmd = args.next().unwrap_or_default();
    let result = match cmd.as_str() {
        "pack" => {
            let input = args.next();
            let out_dir = args.next();
            let k: usize = args.next().and_then(|s| s.parse().ok()).unwrap_or(4);
            let m: usize = args.next().and_then(|s| s.parse().ok()).unwrap_or(4);
            match (input, out_dir) {
                (Some(input), Some(out_dir)) => pack_dir(&input, &out_dir, k, m),
                _ => Err("usage: heart-chain pack <file> <dir> [k] [m]".into()),
            }
        }
        "recover" => {
            let dir = args.next();
            let out = args.next();
            match (dir, out) {
                (Some(dir), Some(out)) => recover_dir(&dir, &out),
                _ => Err("usage: heart-chain recover <dir> <out-file>".into()),
            }
        }
        "tree" => {
            let dir = args.next();
            match dir {
                Some(dir) => tree_dir(&dir),
                _ => Err("usage: heart-chain tree <dir>".into()),
            }
        }
        "sim" => sim_cmd(&mut args),
        "witness" => {
            let file = args.next();
            match file {
                Some(file) => witness_file(&file),
                _ => Err("usage: heart-chain witness <file>".into()),
            }
        }
        _ => Err("commands: pack, recover, tree, sim, witness".into()),
    };
    match result {
        Ok(msg) => {
            if !msg.is_empty() {
                println!("{msg}");
            }
            ExitCode::SUCCESS
        }
        Err(err) => {
            eprintln!("{err}");
            ExitCode::from(1)
        }
    }
}

fn witness_file(path: &str) -> Result<String, String> {
    let raw = fs::read(path).map_err(|e| e.to_string())?;
    let n = witness_txs(raw.len() as u64);
    Ok(format!("{} bytes, {n} witness txs of 397333", raw.len()))
}

fn sim_cmd(args: &mut impl Iterator<Item = String>) -> Result<String, String> {
    let w: f64 = args.next().and_then(|s| s.parse().ok()).unwrap_or(0.0);
    let yaw: f64 = args.next().and_then(|s| s.parse().ok()).unwrap_or(0.7);
    let phi: f64 = args.next().and_then(|s| s.parse().ok()).unwrap_or(0.9);
    let out = args.next().unwrap_or_else(|| "-".into());
    if ![w, yaw, phi].iter().all(|n| n.is_finite()) {
        return Err("w, yaw, and phi have to be finite".into());
    }
    let bytes = space_sim::render(w, yaw, phi);
    if out == "-" {
        std::io::stdout().write_all(&bytes).map_err(|e| e.to_string())?;
        Ok(String::new())
    } else {
        fs::write(&out, &bytes).map_err(|e| e.to_string())?;
        Ok(format!("wrote {} bytes", bytes.len()))
    }
}

fn pack_dir(input: &str, out_dir: &str, k: usize, m: usize) -> Result<String, String> {
    let raw = fs::read(input).map_err(|e| e.to_string())?;
    let shards = pack(&raw, k, m)?;
    fs::create_dir_all(out_dir).map_err(|e| e.to_string())?;
    for shard in &shards {
        let path = Path::new(out_dir).join(format!("shard-{:03}.bin", shard.index));
        fs::write(path, encode_shard(shard)).map_err(|e| e.to_string())?;
    }
    Ok(format!(
        "packed {} bytes into {} shards (k={k} m={m}) of {} bytes",
        raw.len(),
        shards.len(),
        shards[0].body.len()
    ))
}

fn recover_dir(dir: &str, out: &str) -> Result<String, String> {
    let mut shards = Vec::new();
    for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) != Some("bin") {
            continue;
        }
        let bytes = fs::read(&path).map_err(|e| e.to_string())?;
        shards.push(decode_shard(&bytes)?);
    }
    let raw = recover(&shards)?;
    fs::write(out, &raw).map_err(|e| e.to_string())?;
    Ok(format!("recovered {} bytes", raw.len()))
}

fn tree_dir(dir: &str) -> Result<String, String> {
    let mut paths: Vec<_> = fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .map(|e| e.map_err(|err| err.to_string()))
        .collect::<Result<Vec<_>, _>>()?;
    paths.retain(|e| e.path().extension().and_then(|s| s.to_str()) == Some("bin"));
    paths.sort_by_key(|e| e.file_name());
    if paths.is_empty() {
        return Err("no shard files".into());
    }
    let mut leaves = Vec::new();
    let mut lines = Vec::new();
    for entry in paths {
        let bytes = fs::read(entry.path()).map_err(|e| e.to_string())?;
        let hash = sha256(&bytes);
        lines.push(format!("{} {}", entry.file_name().to_string_lossy(), hex(&hash)));
        leaves.push(hash);
    }
    let root = merkle_root(&leaves)?;
    lines.push(format!("root {}", hex(&root)));
    Ok(lines.join("\n"))
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}
