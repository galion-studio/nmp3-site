use std::env;
use std::fs::File;
use std::io::{Read, Write};
use std::process::ExitCode;

const MAGIC: &[u8; 4] = b"SVOX";
const HEADER: usize = 12;
const RECORD: usize = 16;

struct Cell {
    x: i32,
    y: i32,
    z: i32,
    v: f32,
}

fn main() -> ExitCode {
    let mut args = env::args().skip(1);
    let cmd = args.next().unwrap_or_default();
    let result = match cmd.as_str() {
        "write" => write_cmd(args.next(), args.next(), args.next(), args.next(), args.next()),
        "read" => read_cmd(args.next()),
        _ => Err("usage: svox write <file> <x> <y> <z> <value> | svox read <file>".into()),
    };
    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            eprintln!("{err}");
            ExitCode::from(1)
        }
    }
}

fn write_cmd(path: Option<String>, x: Option<String>, y: Option<String>, z: Option<String>, v: Option<String>) -> Result<(), String> {
    let path = path.ok_or("missing file")?;
    let cell = Cell {
        x: parse_i32(x.ok_or("missing x")?)?,
        y: parse_i32(y.ok_or("missing y")?)?,
        z: parse_i32(z.ok_or("missing z")?)?,
        v: v.ok_or("missing value")?.parse::<f32>().map_err(|_| "value is not a float")?,
    };
    let mut cells = read_file(&path).unwrap_or_else(|_| Vec::new());
    if let Some(existing) = cells.iter_mut().find(|c| c.x == cell.x && c.y == cell.y && c.z == cell.z) {
        *existing = cell;
    } else {
        cells.push(cell);
    }
    let mut file = File::create(&path).map_err(|e| e.to_string())?;
    file.write_all(&encode(&cells)).map_err(|e| e.to_string())?;
    println!("wrote {} cells to {path}", cells.len());
    Ok(())
}

fn read_cmd(path: Option<String>) -> Result<(), String> {
    let path = path.ok_or("missing file")?;
    let cells = read_file(&path)?;
    for cell in cells {
        println!("{} {} {} {}", cell.x, cell.y, cell.z, cell.v);
    }
    Ok(())
}

fn parse_i32(text: String) -> Result<i32, String> {
    text.parse::<i32>().map_err(|_| format!("{text} is not an i32"))
}

fn read_file(path: &str) -> Result<Vec<Cell>, String> {
    let mut file = File::open(path).map_err(|e| e.to_string())?;
    let mut bytes = Vec::new();
    file.read_to_end(&mut bytes).map_err(|e| e.to_string())?;
    decode(&bytes)
}

fn encode(cells: &[Cell]) -> Vec<u8> {
    let mut out = vec![0u8; HEADER + cells.len() * RECORD];
    out[..4].copy_from_slice(MAGIC);
    out[4] = 1;
    out[8..12].copy_from_slice(&(cells.len() as u32).to_le_bytes());
    for (i, cell) in cells.iter().enumerate() {
        let at = HEADER + i * RECORD;
        out[at..at + 4].copy_from_slice(&cell.x.to_le_bytes());
        out[at + 4..at + 8].copy_from_slice(&cell.y.to_le_bytes());
        out[at + 8..at + 12].copy_from_slice(&cell.z.to_le_bytes());
        out[at + 12..at + 16].copy_from_slice(&cell.v.to_le_bytes());
    }
    out
}

fn decode(bytes: &[u8]) -> Result<Vec<Cell>, String> {
    if bytes.len() < HEADER || &bytes[0..4] != MAGIC {
        return Err("not an SVOX file".into());
    }
    if bytes[4] != 1 {
        return Err("unsupported SVOX version".into());
    }
    let count = u32::from_le_bytes(bytes[8..12].try_into().unwrap()) as usize;
    if bytes.len() != HEADER + count * RECORD {
        return Err("SVOX length does not match the count".into());
    }
    let mut cells = Vec::with_capacity(count);
    for i in 0..count {
        let at = HEADER + i * RECORD;
        cells.push(Cell {
            x: i32::from_le_bytes(bytes[at..at + 4].try_into().unwrap()),
            y: i32::from_le_bytes(bytes[at + 4..at + 8].try_into().unwrap()),
            z: i32::from_le_bytes(bytes[at + 8..at + 12].try_into().unwrap()),
            v: f32::from_le_bytes(bytes[at + 12..at + 16].try_into().unwrap()),
        });
    }
    Ok(cells)
}
