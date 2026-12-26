# Rust memory, in this crate

## What Rust checks

- Ownership: a Vec or a fixed array has one owner.
- A borrow is a loan, and the compiler rejects a second writer while a reader exists.
- A fixed array `[f64; 5]` cannot grow, so a write stays inside those 5 slots.

## The safe path

The module comment says that on x86-64 the plane, fold, projection, and light are space.s, and that on wasm the same formulas run in Rust. That split is `sim_asm` against `sim_rust`. On wasm, `sim_asm` is off.

- `cell_chain` returns `[f64; 5]`: the plane point, then −1, 0, 1.
- `bond_chain` returns `[f64; 12]`: six neighbor planes, two doubles each.
- No pointer is taken on that path.

## The unsafe boundary

`unsafe` appears where Rust calls the assembly in space.s. The contract is a pointer to a buffer the Rust side just created.

- `[0.0; 5]` for `sim_chain`.
- `[0.0; 12]` for `sim_bond`.

Rust cannot check that the assembly writes only inside that buffer. That is the hole. The assembly comment says `sim_chain` writes `out[0..2]` as the plane and `out[2..5]` as u. Five doubles. If the assembly wrote a sixth, that would be a real bug. This note does not claim it does.

`hyper.rs` has an `unsafe extern "C"` block of the same kind.

- `sim_spin` is called with a `[0.0; 4]` buffer.
- `sim_divide` is called with a `[0.0; 2]` buffer.

## The pointer the page holds

The frames are `thread_local` `RefCell`s.

- `FRAME`, `ROOF_FRAME`, `FIELD_FRAME`, `LADDER_FRAME`, and `CELL_MAP` hold a `Vec<u8>`.
- `JOIN_FRAME` holds `[f64; 4]`. `CHAIN_FRAME` holds `[f64; 5]`.

The len exports copy the bytes into a cell. The matching ptr export returns a pointer into that cell. It does not copy again.

- `render_len` fills `FRAME`. `render_ptr` returns that pointer.
- `roof_len` fills `ROOF_FRAME`. `roof_ptr` returns that pointer.
- `field_len`, `ladder_len`, and `cellmap_len` fill their cells. `field_ptr`, `ladder_ptr`, and `cellmap_ptr` only return the pointer.
- `chain_ptr` writes `cell_chain` into `CHAIN_FRAME`, then returns a pointer into that cell.
- `join_ptr` writes the join into `JOIN_FRAME`, then returns a pointer into that cell.

The pointer is valid until the next call that replaces the same cell. Two calls that share one frame must not overlap. Wasm is single-threaded here, so the page calls len, then ptr, then reads, before the next len.

## What this is not

- This is not a proof that 2 MB holds 200 GB.
- Memory safety means the buffer is not written past its end.
- It does not mean the bytes are a larger file.

the Field drawings are unchanged.
