// Layer 3. Read one SHR1 shard header from stdin. No crates.
//   rustc --edition 2024 chain/layer3.rs -o /tmp/heart-layer3
use std::io::Read;
use std::process::ExitCode;

fn main() -> ExitCode {
    let mut buf = Vec::new();
    let read_ok = std::io::stdin().read_to_end(&mut buf).is_ok();
    if !read_ok || buf.len() < 86 || &buf[..4] != b"SHR1" {
        eprintln!("not an SHR1 shard");
        return ExitCode::from(1);
    }
    let index = u16::from_le_bytes(buf[4..6].try_into().unwrap());
    let k = u16::from_le_bytes(buf[6..8].try_into().unwrap());
    let m = u16::from_le_bytes(buf[8..10].try_into().unwrap());
    let shard_len = u32::from_le_bytes(buf[10..14].try_into().unwrap());
    println!("index={index} k={k} m={m} shard_len={shard_len}");
    ExitCode::SUCCESS
}
