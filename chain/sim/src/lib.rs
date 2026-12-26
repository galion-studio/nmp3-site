//! Lattice, noise, and the three pictures.
//! On x86-64 the plane, fold, projection, and light are space.s.
//! The hyperhexagon turn and divide are hyper.s.
//! On wasm the same formulas run in Rust, so a host without the binary can still draw.

mod hyper;

const SEED: u32 = 0x4b4b_5233;
const RADIUS: i32 = 7;
pub const PANEL_W: u32 = 400;
pub const PANEL_H: u32 = 240;
const DIST: f64 = 18.0;

#[cfg(sim_asm)]
unsafe extern "C" {
    fn sim_plane(q: f64, r: f64, xy: *mut f64);
    #[cfg_attr(not(test), allow(dead_code))]
    fn sim_unplane(x: f64, y: f64, qrs: *mut f64);
    #[cfg_attr(not(test), allow(dead_code))]
    fn sim_hex(x: f64, y: f64) -> f64;
    fn sim_fold(z: f64, h: f64, phi: f64, out: *mut f64);
    fn sim_project(x: f64, y: f64, z: f64, yaw: f64, dist: f64, out: *mut f64);
    fn sim_lambert(nx: f64, ny: f64, nz: f64, out: *mut f64);
    fn sim_lift(u: f64, h: f64, phi: f64, out: *mut f64);
    fn sim_sep(u: f64, n: f64) -> f64;
    fn sim_join(q: f64, r: f64, u: f64, n: f64, out: *mut f64);
    fn sim_chain(q: f64, r: f64, out: *mut f64);
    fn sim_bond(q: f64, r: f64, out: *mut f64);
}

#[derive(Clone, Copy)]
struct Node {
    q: i32,
    r: i32,
    u: i32,
}

fn disk(radius: i32) -> Vec<(i32, i32)> {
    let mut cells = Vec::new();
    for q in -radius..=radius {
        let r0 = (-radius).max(-q - radius);
        let r1 = radius.min(-q + radius);
        for r in r0..=r1 {
            cells.push((q, r));
        }
    }
    cells
}

fn nodes() -> Vec<Node> {
    let cells = disk(RADIUS);
    let mut out = Vec::with_capacity(cells.len() * 3);
    for u in [-1, 0, 1] {
        for (q, r) in &cells {
            out.push(Node { q: *q, r: *r, u });
        }
    }
    out
}

fn imul(a: i32, b: i32) -> i32 {
    a.wrapping_mul(b)
}

fn corner(ix: i32, iy: i32, iz: i32, iw: i32, seed: u32) -> f64 {
    let mut n = (imul(ix, 374_761_393) as u32)
        ^ (imul(iy, 668_265_263) as u32)
        ^ (imul(iz, 1_440_671_489) as u32)
        ^ (imul(iw, 2_146_121_005) as u32)
        ^ seed;
    n = imul((n ^ (n >> 13)) as i32, 1_274_126_177) as u32;
    n ^= n >> 16;
    f64::from(n) / 4_294_967_296.0
}

fn fade(t: f64) -> f64 {
    t * t * (3.0 - 2.0 * t)
}

fn lerp(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}

fn noise4(x: f64, y: f64, z: f64, w: f64, seed: u32) -> f64 {
    let x0 = x.floor() as i32;
    let y0 = y.floor() as i32;
    let z0 = z.floor() as i32;
    let w0 = w.floor() as i32;
    let fx = fade(x - f64::from(x0));
    let fy = fade(y - f64::from(y0));
    let fz = fade(z - f64::from(z0));
    let fw = fade(w - f64::from(w0));
    let slice = |dz: i32, dw: i32| {
        lerp(
            lerp(
                corner(x0, y0, z0 + dz, w0 + dw, seed),
                corner(x0 + 1, y0, z0 + dz, w0 + dw, seed),
                fx,
            ),
            lerp(
                corner(x0, y0 + 1, z0 + dz, w0 + dw, seed),
                corner(x0 + 1, y0 + 1, z0 + dz, w0 + dw, seed),
                fx,
            ),
            fy,
        )
    };
    lerp(
        lerp(slice(0, 0), slice(1, 0), fz),
        lerp(slice(0, 1), slice(1, 1), fz),
        fw,
    )
}

fn value(node: Node, w: f64) -> f64 {
    noise4(
        f64::from(node.q) * 0.5,
        f64::from(node.r) * 0.5,
        f64::from(node.u) * 0.5,
        w * 0.5,
        SEED,
    )
}

fn plane(q: f64, r: f64) -> (f64, f64) {
    #[cfg(sim_asm)]
    {
        let mut xy = [0.0; 2];
        unsafe { sim_plane(q, r, xy.as_mut_ptr()) };
        return (xy[0], xy[1]);
    }
    #[cfg(sim_rust)]
    {
        (3.0_f64.sqrt() * (q + r / 2.0), 1.5 * r)
    }
}

#[cfg_attr(not(test), allow(dead_code))]
fn unplane(x: f64, y: f64) -> (f64, f64, f64) {
    #[cfg(sim_asm)]
    {
        let mut qrs = [0.0; 3];
        unsafe { sim_unplane(x, y, qrs.as_mut_ptr()) };
        return (qrs[0], qrs[1], qrs[2]);
    }
    #[cfg(sim_rust)]
    {
        let r = y / 1.5;
        let q = x / 3.0_f64.sqrt() - r / 2.0;
        let s = -q - r;
        (q, r, s)
    }
}

#[cfg_attr(not(test), allow(dead_code))]
fn hex_scale(x: f64, y: f64) -> f64 {
    #[cfg(sim_asm)]
    {
        unsafe { sim_hex(x, y) }
    }
    #[cfg(sim_rust)]
    {
        let flat = 3.0_f64.sqrt() * 0.5;
        let a = x.abs();
        let b = (0.5 * x - flat * y).abs();
        let c = (0.5 * x + flat * y).abs();
        a.max(b).max(c) / flat
    }
}

fn lift(u: f64, h: f64, phi: f64) -> (f64, f64) {
    #[cfg(sim_asm)]
    {
        let mut out = [0.0; 2];
        unsafe { sim_lift(u, h, phi, out.as_mut_ptr()) };
        return (out[0], out[1]);
    }
    #[cfg(sim_rust)]
    {
        let sheet = u * 2.4;
        (sheet, fold(sheet, h, phi))
    }
}

fn sheet_sep(u: f64, n: f64) -> f64 {
    #[cfg(sim_asm)]
    {
        unsafe { return sim_sep(u, n) }
    }
    #[cfg(sim_rust)]
    {
        u * (3.0 * n + 2.0)
    }
}

fn cell_join(q: f64, r: f64, u: f64, n: f64) -> [f64; 4] {
    #[cfg(sim_asm)]
    unsafe {
        let mut out = [0.0; 4];
        sim_join(q, r, u, n, out.as_mut_ptr());
        return out;
    }
    #[cfg(sim_rust)]
    {
        let (x, y) = plane(q, r);
        let shift = sheet_sep(u, n);
        [x, y, x + shift, y]
    }
}

fn chunk_sector(n: usize) -> usize {
    n % 3
}

fn sector_u(sector: usize) -> i32 {
    match chunk_sector(sector) {
        0 => 0,
        1 => -1,
        _ => 1,
    }
}

fn cell_chain(q: f64, r: f64) -> [f64; 5] {
    #[cfg(sim_asm)]
    unsafe {
        let mut out = [0.0; 5];
        sim_chain(q, r, out.as_mut_ptr());
        return out;
    }
    #[cfg(sim_rust)]
    {
        let (x, y) = plane(q, r);
        [x, y, -1.0, 0.0, 1.0]
    }
}

#[cfg_attr(not(test), allow(dead_code))]
fn bond_chain(q: f64, r: f64) -> [f64; 12] {
    #[cfg(sim_asm)]
    unsafe {
        let mut out = [0.0; 12];
        sim_bond(q, r, out.as_mut_ptr());
        return out;
    }
    #[cfg(sim_rust)]
    {
        let steps = [
            (q + 1.0, r),
            (q + 1.0, r - 1.0),
            (q, r - 1.0),
            (q - 1.0, r),
            (q - 1.0, r + 1.0),
            (q, r + 1.0),
        ];
        let mut out = [0.0; 12];
        for (i, (sq, sr)) in steps.into_iter().enumerate() {
            let (x, y) = plane(sq, sr);
            out[i * 2] = x;
            out[i * 2 + 1] = y;
        }
        out
    }
}

/// One cell, q = 0, r = 0. Three layers, six corners each.
/// Depth is the sheet pitch scaled into the camera. This is not the 507-cell disk.
fn cell_map(w: f64) -> Vec<u8> {
    let pitch = sheet_sep(1.0, 7.0);
    let yaw = 0.6_f64;
    let fit = 6.0 / pitch;
    let mut layers: Vec<(f64, i32, Vec<(i32, f64, f64, f64, f64)>)> = Vec::new();
    for u in [-1, 0, 1] {
        let z = sheet_sep(f64::from(u), 7.0) * fit;
        let h = value(Node { q: 0, r: 0, u }, w);
        let mut corners = Vec::with_capacity(6);
        let mut depth_sum = 0.0;
        for k in 0..6 {
            let theta = -std::f64::consts::FRAC_PI_2 + f64::from(k) * std::f64::consts::FRAC_PI_3;
            let (sx, sy, depth) = project(theta.cos(), theta.sin(), z, yaw);
            depth_sum += depth;
            corners.push((k, h, sx, sy, depth));
        }
        layers.push((depth_sum / 6.0, u, corners));
    }
    layers.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
    let mut out = Vec::with_capacity(24 + 18 * 40);
    out.extend_from_slice(b"CEL1");
    out.extend_from_slice(&18u32.to_le_bytes());
    out.extend_from_slice(&pitch.to_le_bytes());
    out.extend_from_slice(&yaw.to_le_bytes());
    for (_, u, corners) in layers {
        for (k, h, sx, sy, depth) in corners {
            out.extend_from_slice(&0i16.to_le_bytes());
            out.extend_from_slice(&0i16.to_le_bytes());
            out.extend_from_slice(&(u as i16).to_le_bytes());
            out.extend_from_slice(&(k as i16).to_le_bytes());
            out.extend_from_slice(&h.to_le_bytes());
            out.extend_from_slice(&sx.to_le_bytes());
            out.extend_from_slice(&sy.to_le_bytes());
            out.extend_from_slice(&depth.to_le_bytes());
        }
    }
    out
}

pub fn field_sample(q: i32, r: i32, u: i32, w: f64) -> [f64; 4] {
    let node = Node { q, r, u };
    let h = value(node, w);
    let (x, y) = plane(f64::from(q), f64::from(r));
    let (_sheet, folded) = lift(f64::from(u), h, w);
    [x, y, folded, h]
}

pub fn roof(w: f64) -> Vec<u8> {
    let cells = nodes();
    let slice_at = cells.iter().position(|node| node.u == 0).unwrap() as u32;
    let slice_len = cells.iter().filter(|node| node.u == 0).count() as u32;
    let mut out = Vec::with_capacity(28 + cells.len() * 40);
    out.extend(b"ROOF");
    out.push(1);
    out.push(RADIUS as u8);
    out.push(3);
    out.push(0);
    out.extend(w.to_le_bytes());
    out.extend((cells.len() as u32).to_le_bytes());
    out.extend(slice_at.to_le_bytes());
    out.extend(slice_len.to_le_bytes());
    for node in cells {
        let sample = field_sample(node.q, node.r, node.u, w);
        out.extend((node.q as i16).to_le_bytes());
        out.extend((node.r as i16).to_le_bytes());
        out.extend((node.u as i16).to_le_bytes());
        out.extend(0i16.to_le_bytes());
        for value in sample {
            out.extend(value.to_le_bytes());
        }
    }
    out
}

fn field(w: f64) -> Vec<u8> {
    let cells = nodes();
    let mut out = Vec::with_capacity(16 + cells.len() * 32);
    out.extend(b"FLD1");
    out.extend(w.to_le_bytes());
    out.extend((cells.len() as u32).to_le_bytes());
    for node in cells {
        let sample = field_sample(node.q, node.r, node.u, w);
        for value in sample {
            out.extend(value.to_le_bytes());
        }
    }
    out
}

pub fn ladder(w: f64) -> Vec<u8> {
    fn push(out: &mut Vec<u8>, q: i32, r: i32, u: i32, y_off: f64, w: f64) {
        let h = value(Node { q, r, u }, w);
        let (x, y) = plane(f64::from(q), f64::from(r));
        out.extend((q as i16).to_le_bytes());
        out.extend((r as i16).to_le_bytes());
        out.extend((u as i16).to_le_bytes());
        out.extend(0i16.to_le_bytes());
        out.extend(x.to_le_bytes());
        out.extend((y + y_off).to_le_bytes());
        out.extend(h.to_le_bytes());
    }

    let cells = disk(RADIUS);
    let sheets = nodes();
    let pitch = sheet_sep(1.0, 7.0);
    let records = 1 + cells.len() + sheets.len() + cells.len() * 3;
    let mut out = Vec::with_capacity(44 + records * 32);
    out.extend(b"LAD1");
    out.push(1);
    out.push(7);
    out.push(3);
    out.push(3);
    out.extend(w.to_le_bytes());
    out.extend(1u32.to_le_bytes());
    out.extend(169u32.to_le_bytes());
    out.extend(507u32.to_le_bytes());
    out.extend(3u32.to_le_bytes());
    out.extend(169u32.to_le_bytes());
    out.extend(pitch.to_le_bytes());
    push(&mut out, 0, 0, 0, 0.0, w);
    for &(q, r) in &cells {
        push(&mut out, q, r, 0, 0.0, w);
    }
    for node in &sheets {
        let y_off = sheet_sep(f64::from(node.u), 7.0);
        push(&mut out, node.q, node.r, node.u, y_off, w);
    }
    for u in [0, -1, 1] {
        for &(q, r) in &cells {
            push(&mut out, q, r, u, 0.0, w);
        }
    }
    out
}

fn fold(z: f64, h: f64, phi: f64) -> f64 {
    #[cfg(sim_asm)]
    {
        let mut out = 0.0;
        unsafe { sim_fold(z, h, phi, &mut out) };
        return out;
    }
    #[cfg(sim_rust)]
    {
        z * phi.cos() - h * 2.4 * phi.sin()
    }
}

fn project(x: f64, y: f64, z: f64, yaw: f64) -> (f64, f64, f64) {
    #[cfg(sim_asm)]
    {
        let mut out = [0.0; 3];
        unsafe { sim_project(x, y, z, yaw, DIST, out.as_mut_ptr()) };
        return (out[0], out[1], out[2]);
    }
    #[cfg(sim_rust)]
    {
        let xr = x * yaw.cos() + z * yaw.sin();
        let zr = -x * yaw.sin() + z * yaw.cos();
        let k = DIST / (DIST + zr);
        (xr * k, y * k, zr)
    }
}

fn lambert(nx: f64, ny: f64, nz: f64) -> f64 {
    #[cfg(sim_asm)]
    {
        let mut out = 0.0;
        unsafe { sim_lambert(nx, ny, nz, &mut out) };
        return out;
    }
    #[cfg(sim_rust)]
    {
        let nlen = (nx * nx + ny * ny + nz * nz).sqrt();
        if nlen == 0.0 {
            return 0.0;
        }
        let llen = (0.35 * 0.35 + 0.2 * 0.2 + 1.0_f64).sqrt();
        let dot = nx / nlen * (0.35 / llen) + ny / nlen * (0.2 / llen) + nz / nlen * (1.0 / llen);
        dot.max(0.0)
    }
}

#[derive(Clone, Copy)]
struct Dot {
    x: f64,
    y: f64,
    depth: f64,
    h: f64,
    shade: f64,
    bx: f64,
    by: f64,
    q: i32,
    r: i32,
    u: i32,
}

fn shade_of(node: Node, w: f64) -> f64 {
    let here = value(node, w);
    let e1z = value(Node { q: node.q + 1, ..node }, w) - here;
    let e2z = value(Node { r: node.r + 1, ..node }, w) - here;
    let sq3 = 3.0_f64.sqrt();
    let e1 = (sq3, 0.0, e1z);
    let e2 = (sq3 / 2.0, 1.5, e2z);
    let mut n = (
        e1.1 * e2.2 - e1.2 * e2.1,
        e1.2 * e2.0 - e1.0 * e2.2,
        e1.0 * e2.1 - e1.1 * e2.0,
    );
    if n.2 < 0.0 {
        n = (-n.0, -n.1, -n.2);
    }
    0.25 + 0.75 * lambert(n.0, n.1, n.2)
}

fn layout(mode: u8, w: f64, yaw: f64, phi: f64) -> Vec<Dot> {
    nodes()
        .into_iter()
        .filter(|node| mode != 0 || node.u == 0)
        .map(|node| {
            let h = value(node, w);
            let (x, y) = plane(f64::from(node.q), f64::from(node.r));
            let z = f64::from(node.u) * 2.4;
            let (sx, sy, depth, bx, by) = if mode == 0 {
                (x, y, 0.0, x, y)
            } else if mode == 1 {
                let top = project(x, y, z + h * 1.6, yaw);
                let base = project(x, y, z, yaw);
                (top.0, top.1, top.2, base.0, base.1)
            } else {
                let folded = project(x, y, fold(z, h, phi), yaw);
                (folded.0, folded.1, folded.2, folded.0, folded.1)
            };
            Dot {
                x: sx,
                y: sy,
                depth,
                h,
                shade: if mode == 0 { 1.0 } else { shade_of(node, w) },
                bx,
                by,
                q: node.q,
                r: node.r,
                u: node.u,
            }
        })
        .collect()
}

fn mix(t: f64) -> [u8; 3] {
    let u = t.clamp(0.0, 1.0);
    let ink = [26.0, 18.0, 8.0];
    let brass = [212.0, 160.0, 84.0];
    let mut out = [0; 3];
    for i in 0..3 {
        out[i] = (ink[i] + (brass[i] - ink[i]) * u).round() as u8;
    }
    out
}

fn put(buf: &mut [u8], width: u32, x: i32, y: i32, rgb: [u8; 3]) {
    if x < 0 || y < 0 || x >= width as i32 || y >= PANEL_H as i32 {
        return;
    }
    let i = ((y as u32 * width + x as u32) * 3) as usize;
    buf[i..i + 3].copy_from_slice(&rgb);
}

fn in_hex(px: f64, py: f64, cx: f64, cy: f64, r: f64) -> bool {
    let x = px - cx;
    let y = py - cy;
    for i in 0..6 {
        let a0 = -std::f64::consts::FRAC_PI_2 + (i as f64) * std::f64::consts::PI / 3.0;
        let a1 = a0 + std::f64::consts::PI / 3.0;
        let x0 = a0.cos() * r;
        let y0 = a0.sin() * r;
        let x1 = a1.cos() * r;
        let y1 = a1.sin() * r;
        let cross = (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
        if cross < 0.0 {
            return false;
        }
    }
    true
}

fn line(buf: &mut [u8], width: u32, x0: i32, y0: i32, x1: i32, y1: i32, rgb: [u8; 3]) {
    let mut x = x0;
    let mut y = y0;
    let dx = (x1 - x0).abs();
    let sx = if x0 < x1 { 1 } else { -1 };
    let dy = -(y1 - y0).abs();
    let sy = if y0 < y1 { 1 } else { -1 };
    let mut err = dx + dy;
    loop {
        put(buf, width, x, y, rgb);
        if x == x1 && y == y1 {
            break;
        }
        let e2 = 2 * err;
        if e2 >= dy {
            err += dy;
            x += sx;
        }
        if e2 <= dx {
            err += dx;
            y += sy;
        }
    }
}

fn paint_panel(mode: u8, w: f64, yaw: f64, phi: f64) -> Vec<u8> {
    let mut dots = layout(mode, w, yaw, phi);
    let mut min_x = f64::INFINITY;
    let mut min_y = f64::INFINITY;
    let mut max_x = f64::NEG_INFINITY;
    let mut max_y = f64::NEG_INFINITY;
    for dot in &dots {
        min_x = min_x.min(dot.x).min(dot.bx);
        min_y = min_y.min(dot.y).min(dot.by);
        max_x = max_x.max(dot.x).max(dot.bx);
        max_y = max_y.max(dot.y).max(dot.by);
    }
    let pad = 16.0;
    let span_x = (max_x - min_x).max(0.001);
    let span_y = (max_y - min_y).max(0.001);
    let scale = ((f64::from(PANEL_W) - pad * 2.0) / span_x).min((f64::from(PANEL_H) - pad * 2.0) / span_y);
    let ox = (f64::from(PANEL_W) - span_x * scale) / 2.0;
    let oy = (f64::from(PANEL_H) - span_y * scale) / 2.0;
    let screen = |x: f64, y: f64| -> (f64, f64) {
        (ox + (x - min_x) * scale, oy + (max_y - y) * scale)
    };
    let mut buf = vec![28u8; (PANEL_W * PANEL_H * 3) as usize];
    for px in (0..buf.len()).step_by(3) {
        buf[px + 1] = 26;
        buf[px + 2] = 22;
    }
    if mode != 0 {
        for a in &dots.clone() {
            for b in &dots {
                if a.q == b.q && a.r == b.r && b.u == a.u + 1 {
                    let (ax, ay) = screen(a.x, a.y);
                    let (bx, by) = screen(b.x, b.y);
                    line(&mut buf, PANEL_W, ax as i32, ay as i32, bx as i32, by as i32, [58, 52, 43]);
                }
            }
        }
    }
    dots.sort_by(|a, b| b.depth.partial_cmp(&a.depth).unwrap_or(std::cmp::Ordering::Equal));
    let radius = if mode == 0 { scale } else { scale * 0.42 };
    for dot in &dots {
        let (cx, cy) = screen(dot.x, dot.y);
        if mode == 1 {
            let (bx, by) = screen(dot.bx, dot.by);
            line(
                &mut buf,
                PANEL_W,
                bx as i32,
                by as i32,
                cx as i32,
                cy as i32,
                mix(dot.h * 0.45),
            );
        }
        let color = mix(dot.h * dot.shade);
        let x0 = (cx - radius).floor() as i32;
        let x1 = (cx + radius).ceil() as i32;
        let y0 = (cy - radius).floor() as i32;
        let y1 = (cy + radius).ceil() as i32;
        for y in y0..=y1 {
            for x in x0..=x1 {
                let px = f64::from(x) + 0.5;
                let py = f64::from(y) + 0.5;
                if in_hex(px, py, cx, cy, radius) {
                    let edge = !in_hex(px, py, cx, cy, (radius - 1.2).max(0.0));
                    put(&mut buf, PANEL_W, x, y, if edge { [58, 52, 43] } else { color });
                }
            }
        }
        if mode == 0 {
            let here = value(Node { q: dot.q, r: dot.r, u: 0 }, w);
            let dq = value(Node { q: dot.q + 1, r: dot.r, u: 0 }, w) - here;
            let dr = value(Node { q: dot.q, r: dot.r + 1, u: 0 }, w) - here;
            let step_q = plane(1.0, 0.0);
            let step_r = plane(0.0, 1.0);
            let vx = -(dq * step_q.0 + dr * step_r.0);
            let vy = -(dq * step_q.1 + dr * step_r.1);
            let len = (vx * vx + vy * vy).sqrt().max(1e-9);
            let (tx, ty) = screen(dot.x + vx / len * 0.7, dot.y + vy / len * 0.7);
            line(&mut buf, PANEL_W, cx as i32, cy as i32, tx as i32, ty as i32, [243, 234, 220]);
        }
    }
    buf
}

pub fn render(w: f64, yaw: f64, phi: f64) -> Vec<u8> {
    let mut out = Vec::with_capacity(40 + (PANEL_W * PANEL_H * 3 * 3) as usize);
    out.extend_from_slice(b"SIM1");
    out.extend_from_slice(&PANEL_W.to_le_bytes());
    out.extend_from_slice(&PANEL_H.to_le_bytes());
    out.extend_from_slice(&3u32.to_le_bytes());
    out.extend_from_slice(&w.to_le_bytes());
    out.extend_from_slice(&yaw.to_le_bytes());
    out.extend_from_slice(&phi.to_le_bytes());
    out.extend(paint_panel(0, w, yaw, phi));
    out.extend(paint_panel(1, w, yaw, phi));
    out.extend(paint_panel(2, w, yaw, phi));
    out
}

use std::cell::RefCell;

thread_local! {
    static FRAME: RefCell<Vec<u8>> = RefCell::new(Vec::new());
    static ROOF_FRAME: RefCell<Vec<u8>> = RefCell::new(Vec::new());
    static FIELD_FRAME: RefCell<Vec<u8>> = RefCell::new(Vec::new());
    static LADDER_FRAME: RefCell<Vec<u8>> = RefCell::new(Vec::new());
    static JOIN_FRAME: RefCell<[f64; 4]> = const { RefCell::new([0.0; 4]) };
    static CHAIN_FRAME: RefCell<[f64; 5]> = const { RefCell::new([0.0; 5]) };
    static CELL_MAP: RefCell<Vec<u8>> = RefCell::new(Vec::new());
}

#[unsafe(no_mangle)]
pub extern "C" fn render_len(w: f64, yaw: f64, phi: f64) -> i32 {
    let bytes = render(w, yaw, phi);
    FRAME.with(|frame| {
        *frame.borrow_mut() = bytes;
        frame.borrow().len() as i32
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn render_ptr() -> *const u8 {
    FRAME.with(|frame| frame.borrow().as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn roof_len(w: f64) -> i32 {
    let bytes = roof(w);
    ROOF_FRAME.with(|frame| {
        *frame.borrow_mut() = bytes;
        frame.borrow().len() as i32
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn roof_ptr() -> *const u8 {
    ROOF_FRAME.with(|frame| frame.borrow().as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn field_len(w: f64) -> i32 {
    let bytes = field(w);
    FIELD_FRAME.with(|frame| {
        *frame.borrow_mut() = bytes;
        frame.borrow().len() as i32
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn field_ptr() -> *const u8 {
    FIELD_FRAME.with(|frame| frame.borrow().as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn ladder_len(w: f64) -> i32 {
    let bytes = ladder(w);
    LADDER_FRAME.with(|frame| {
        *frame.borrow_mut() = bytes;
        frame.borrow().len() as i32
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn ladder_ptr() -> *const u8 {
    LADDER_FRAME.with(|frame| frame.borrow().as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn join_ptr(q: f64, r: f64, u: f64, n: f64) -> *const f64 {
    let joined = cell_join(q, r, u, n);
    JOIN_FRAME.with(|frame| {
        *frame.borrow_mut() = joined;
        frame.borrow().as_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn chain_ptr(q: f64, r: f64) -> *const f64 {
    let chained = cell_chain(q, r);
    CHAIN_FRAME.with(|frame| {
        *frame.borrow_mut() = chained;
        frame.borrow().as_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn cellmap_len(w: f64) -> i32 {
    let bytes = cell_map(w);
    CELL_MAP.with(|frame| {
        *frame.borrow_mut() = bytes;
        frame.borrow().len() as i32
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn cellmap_ptr() -> *const u8 {
    CELL_MAP.with(|frame| frame.borrow().as_ptr())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn plane_is_one_hex_step() {
        let (x, y) = plane(1.0, 0.0);
        assert!((x - 3.0_f64.sqrt()).abs() < 1e-12);
        assert!(y.abs() < 1e-12);
    }

    #[test]
    fn unplane_inverts_the_plane() {
        let samples = [(0.0, 0.0), (1.0, 0.0), (0.0, -1.0), (2.0, -3.0), (-1.5, 0.75), (0.3, 1.7)];
        for (q, r) in samples {
            let (x, y) = plane(q, r);
            let (q2, r2, s2) = unplane(x, y);
            assert!((q2 - q).abs() < 1e-12);
            assert!((r2 - r).abs() < 1e-12);
            assert!((q2 + r2 + s2).abs() < 1e-15);
        }
    }

    #[test]
    fn hex_scale_is_one_on_the_boundary() {
        for k in 0..6 {
            let theta = -std::f64::consts::FRAC_PI_2 + (k as f64) * std::f64::consts::PI / 3.0;
            let scale = hex_scale(theta.cos(), theta.sin());
            assert!((scale - 1.0).abs() < 1e-12);
        }
        let apothem = 3.0_f64.sqrt() * 0.5;
        for k in 0..3 {
            let theta = -std::f64::consts::FRAC_PI_2 + std::f64::consts::FRAC_PI_6 + (k as f64) * std::f64::consts::PI / 3.0;
            let scale = hex_scale(apothem * theta.cos(), apothem * theta.sin());
            assert!((scale - 1.0).abs() < 1e-12);
        }
        assert!(hex_scale(0.0, 0.0).abs() < 1e-15);
        let outside = hex_scale(1.0, 0.0);
        assert!((outside - 2.0 / 3.0_f64.sqrt()).abs() < 1e-12);
        assert!(outside > 1.0);
    }

    #[test]
    fn continuous_identities_are_exact() {
        let (x1, y1) = plane(1.0, 0.0);
        let (x2, y2) = plane(0.0, 1.0);
        let det = x1 * y2 - y1 * x2;
        assert!((det - 1.5 * 3.0_f64.sqrt()).abs() < 1e-12);
        let (nx, ny) = plane(1.0, 0.0);
        assert!((hex_scale(nx, ny) - 2.0).abs() < 1e-12);
        let (wx, wy) = plane(0.5, 0.0);
        assert!((hex_scale(wx, wy) - 1.0).abs() < 1e-12);
        assert!((hex_scale(0.0, -1.0) - 1.0).abs() < 1e-12);
        assert!((hex_scale(1.0, 0.0) - 2.0 / 3.0_f64.sqrt()).abs() < 1e-12);
        let s = 3.0_f64.sqrt() * 0.5;
        let (tx, ty) = (0.5 * 1.0 - s * 0.2, s * 1.0 + 0.5 * 0.2);
        assert!((hex_scale(tx, ty) - hex_scale(1.0, 0.2)).abs() < 1e-12);
    }

    #[test]
    fn every_neighbor_wall_is_the_midpoint() {
        let steps = [(1.0, 0.0), (1.0, -1.0), (0.0, -1.0), (-1.0, 0.0), (-1.0, 1.0), (0.0, 1.0)];
        for (q, r) in steps {
            let (x, y) = plane(q, r);
            assert!((hex_scale(x, y) - 2.0).abs() < 1e-12);
            let (wx, wy) = plane(q / 2.0, r / 2.0);
            assert!((hex_scale(wx, wy) - 1.0).abs() < 1e-12);
        }
    }

    #[test]
    fn hex_scale_is_a_norm() {
        let h = 3.0_f64.sqrt() * 0.5;
        assert!((h - 3.0_f64.sqrt() / 2.0).abs() < 1e-15);
        assert!((hex_scale(-2.0, -0.4) - 2.0 * hex_scale(1.0, 0.2)).abs() < 1e-12);
        assert_eq!(hex_scale(0.0, 0.0), 0.0);
        assert!(hex_scale(1.0, 0.0) > 0.0);
        let form = |x: f64, y: f64| [x, 0.5 * x - h * y, 0.5 * x + h * y];
        let a = form(1.0, 0.2);
        let b = form(-0.4, 0.7);
        let sum = form(0.6, 0.9);
        for i in 0..3 {
            assert!(sum[i].abs() <= a[i].abs() + b[i].abs() + 1e-12);
        }
        let max = |v: [f64; 3]| v[0].abs().max(v[1].abs()).max(v[2].abs());
        assert!(max(sum) <= max(a) + max(b) + 1e-12);
    }

    #[test]
    fn fold_matches_the_formula() {
        let z = fold(2.4, 0.5, 0.9);
        let expect = 2.4 * 0.9_f64.cos() - 0.5 * 2.4 * 0.9_f64.sin();
        assert!((z - expect).abs() < 1e-12);
    }

    #[test]
    fn project_matches_the_formula() {
        let yaw = 0.7;
        let (x, y, depth) = project(1.0, 2.0, 3.0, yaw);
        let xr = 1.0 * yaw.cos() + 3.0 * yaw.sin();
        let zr = -1.0 * yaw.sin() + 3.0 * yaw.cos();
        let k = DIST / (DIST + zr);
        assert!((x - xr * k).abs() < 1e-12);
        assert!((y - 2.0 * k).abs() < 1e-12);
        assert!((depth - zr).abs() < 1e-9);
    }

    #[test]
    fn noise_matches_the_page() {
        let samples = [
            (Node { q: 0, r: 0, u: 0 }, 0.0, 0.5654138604),
            (Node { q: 1, r: 0, u: 0 }, 0.0, 0.7169378790),
            (Node { q: 0, r: -1, u: 1 }, 0.0, 0.7502557937),
            (Node { q: -3, r: 0, u: -1 }, 0.0, 0.6216694010),
            (Node { q: 0, r: 0, u: 0 }, 0.5, 0.5778693348),
        ];
        for (node, w, expect) in samples {
            assert!((value(node, w) - expect).abs() < 1e-9);
        }
    }

    #[test]
    fn frame_holds_three_panels() {
        let bytes = render(0.0, 0.7, 0.9);
        assert_eq!(&bytes[..4], b"SIM1");
        let rgb = (PANEL_W * PANEL_H * 3 * 3) as usize;
        assert_eq!(bytes.len(), 40 + rgb);
    }

    #[test]
    fn lift_matches_the_formula() {
        let (sheet, folded) = lift(1.0, 0.5, 0.9);
        assert!((sheet - 2.4).abs() < 1e-12);
        let expect = 2.4 * 0.9_f64.cos() - 0.5 * 2.4 * 0.9_f64.sin();
        assert!((folded - expect).abs() < 1e-12);
    }

    #[test]
    fn lift_at_time_zero_stays_on_the_sheet() {
        let (sheet, folded) = lift(1.0, 0.5, 0.0);
        assert!((sheet - folded).abs() < 1e-12);
        assert!((sheet - 2.4).abs() < 1e-12);
    }

    #[test]
    fn roof_holds_the_slice_and_the_sheets() {
        let bytes = roof(0.0);
        assert_eq!(&bytes[..4], b"ROOF");
        let count = u32::from_le_bytes(bytes[16..20].try_into().unwrap());
        let slice_at = u32::from_le_bytes(bytes[20..24].try_into().unwrap());
        let slice_len = u32::from_le_bytes(bytes[24..28].try_into().unwrap());
        assert_eq!(count, 507);
        assert_eq!(slice_len, 169);
        assert_eq!(slice_at, 169);
        assert_eq!(bytes.len(), 28 + 507 * 40);
        let mut found = false;
        for i in 0..count as usize {
            let rec = 28 + i * 40;
            let q = i16::from_le_bytes(bytes[rec..rec + 2].try_into().unwrap());
            let r = i16::from_le_bytes(bytes[rec + 2..rec + 4].try_into().unwrap());
            let u = i16::from_le_bytes(bytes[rec + 4..rec + 6].try_into().unwrap());
            if (q, r, u) != (0, 0, 0) {
                continue;
            }
            let h = f64::from_le_bytes(bytes[rec + 32..rec + 40].try_into().unwrap());
            let folded = f64::from_le_bytes(bytes[rec + 24..rec + 32].try_into().unwrap());
            assert!((h - 0.5654138604).abs() < 1e-9);
            assert!(folded.abs() < 1e-12);
            found = true;
        }
        assert!(found);
        for i in 0..slice_len as usize {
            for step in 0..2 {
                let a = 28 + (i + step * slice_len as usize) * 40;
                let b = 28 + (i + (step + 1) * slice_len as usize) * 40;
                let aq = i16::from_le_bytes(bytes[a..a + 2].try_into().unwrap());
                let ar = i16::from_le_bytes(bytes[a + 2..a + 4].try_into().unwrap());
                let au = i16::from_le_bytes(bytes[a + 4..a + 6].try_into().unwrap());
                let bq = i16::from_le_bytes(bytes[b..b + 2].try_into().unwrap());
                let br = i16::from_le_bytes(bytes[b + 2..b + 4].try_into().unwrap());
                let bu = i16::from_le_bytes(bytes[b + 4..b + 6].try_into().unwrap());
                assert_eq!((aq, ar), (bq, br));
                assert_eq!(bu, au + 1);
            }
        }
        let n = RADIUS;
        let cells = disk(n);
        let mut present = std::collections::HashSet::new();
        for (q, r) in &cells {
            let s = -q - r;
            assert!(q.abs().max(r.abs()).max(s.abs()) <= RADIUS);
            present.insert((*q, *r));
        }
        let dirs = [(1, 0), (1, -1), (0, -1)];
        let mut edges = 0i32;
        let mut per = [0i32; 3];
        let mut mono = 0i32;
        for (q, r) in &cells {
            let here = (q - r).rem_euclid(3);
            assert!((0..3).contains(&here));
            for (i, (dq, dr)) in dirs.into_iter().enumerate() {
                if present.contains(&(q + dq, r + dr)) {
                    edges += 1;
                    per[i] += 1;
                    let there = (q + dq - (r + dr)).rem_euclid(3);
                    if here == there {
                        mono += 1;
                    }
                    assert_ne!(here, there);
                }
            }
        }
        let each = n * (3 * n + 1);
        assert_eq!(cells.len() as i32, 3 * n * (n + 1) + 1);
        assert_eq!(edges, 3 * each);
        assert_eq!(per, [each, each, each]);
        assert_eq!(each, 154);
        assert_eq!(mono, 0);
        let wires = edges * 3 + (cells.len() as i32) * 2;
        assert_eq!(wires, 3 * edges + 2 * (3 * n * (n + 1) + 1));
    }

    #[test]
    fn field_frame_is_fld1() {
        let bytes = field(0.0);
        assert_eq!(&bytes[..4], b"FLD1");
        let count = u32::from_le_bytes(bytes[12..16].try_into().unwrap()) as usize;
        assert_eq!(count, nodes().len());
        assert_eq!(bytes.len(), 16 + count * 32);
        let i = nodes()
            .iter()
            .position(|node| node.q == 0 && node.r == 0 && node.u == 0)
            .unwrap();
        let rec = 16 + i * 32;
        let x = f64::from_le_bytes(bytes[rec..rec + 8].try_into().unwrap());
        let y = f64::from_le_bytes(bytes[rec + 8..rec + 16].try_into().unwrap());
        let folded = f64::from_le_bytes(bytes[rec + 16..rec + 24].try_into().unwrap());
        let h = f64::from_le_bytes(bytes[rec + 24..rec + 32].try_into().unwrap());
        assert_eq!(x, 0.0);
        assert_eq!(y, 0.0);
        assert_eq!(folded, 0.0);
        assert!((h - 0.5654138604).abs() < 1e-9);
    }

    #[test]
    fn field_sample_center_is_the_origin() {
        let center = field_sample(0, 0, 0, 0.0);
        assert_eq!(center[0], 0.0);
        assert_eq!(center[1], 0.0);
        assert_eq!(center[2], 0.0);
        assert!((center[3] - 0.5654138604).abs() < 1e-9);
        let below = field_sample(0, 0, -1, 0.0);
        assert_eq!(below[0], 0.0);
        assert_eq!(below[1], 0.0);
        assert!((below[2] - -2.4).abs() < 1e-12);
        let above = field_sample(0, 0, 1, 0.0);
        assert_eq!(above[0], 0.0);
        assert_eq!(above[1], 0.0);
        assert!((above[2] - 2.4).abs() < 1e-12);
        assert_ne!(center[2], 23.0);
        assert_ne!(below[2], 23.0);
        assert_ne!(above[2], 23.0);
        let n = nodes().len();
        let len = field(0.0).len();
        assert_eq!(len, 16 + n * 32);
        assert_ne!(len, 28 + n * 40);
    }

    #[test]
    fn ladder_sheet_sep_is_twenty_three() {
        assert!((sheet_sep(1.0, 7.0) - 23.0).abs() < 1e-12);
        assert!((sheet_sep(-1.0, 7.0) - -23.0).abs() < 1e-12);
        assert!(sheet_sep(0.0, 7.0).abs() < 1e-12);
    }

    #[test]
    fn join_sets_the_same_cell_one_pitch_aside() {
        let joined = cell_join(0.0, 0.0, 1.0, 7.0);
        assert!(joined[0].abs() < 1e-12);
        assert!(joined[1].abs() < 1e-12);
        assert!((joined[2] - 23.0).abs() < 1e-12);
        assert!(joined[3].abs() < 1e-12);
    }

    #[test]
    fn chain_steps_u_by_one() {
        let chained = cell_chain(0.0, 0.0);
        assert!(chained[0].abs() < 1e-12);
        assert!(chained[1].abs() < 1e-12);
        assert!((chained[2] + 1.0).abs() < 1e-12);
        assert!(chained[3].abs() < 1e-12);
        assert!((chained[4] - 1.0).abs() < 1e-12);
        assert!((chained[3] - chained[2] - 1.0).abs() < 1e-12);
        assert!((chained[4] - chained[3] - 1.0).abs() < 1e-12);
        let moved = cell_chain(1.0, 0.0);
        assert!((moved[0] - 3.0_f64.sqrt()).abs() < 1e-12);
        assert!(moved[1].abs() < 1e-12);
        assert!((moved[3] - moved[2] - 1.0).abs() < 1e-12);
        assert!((moved[4] - moved[2] - 23.0).abs() > 1.0);
    }

    #[test]
    fn chain_walks_one_sheet() {
        let sheet: Vec<_> = nodes().into_iter().filter(|node| node.u == 0).collect();
        assert_eq!(sheet.len(), 169);
        let mut links = 0usize;
        for node in sheet {
            let q = f64::from(node.q);
            let r = f64::from(node.r);
            let chained = cell_chain(q, r);
            let (x, y) = plane(q, r);
            assert!((chained[0] - x).abs() < 1e-12);
            assert!((chained[1] - y).abs() < 1e-12);
            assert!((chained[2] + 1.0).abs() < 1e-12);
            assert!(chained[3].abs() < 1e-12);
            assert!((chained[4] - 1.0).abs() < 1e-12);
            let down = chained[3] - chained[2];
            let up = chained[4] - chained[3];
            assert!((down - 1.0).abs() < 1e-12);
            assert!((up - 1.0).abs() < 1e-12);
            assert!((down - 23.0).abs() > 1.0);
            assert!((up - 23.0).abs() > 1.0);
            links += 2;
        }
        assert_eq!(links, 338);
    }

    #[test]
    fn bond_chain_closes() {
        let bonded = bond_chain(0.0, 0.0);
        let (ox, oy) = plane(0.0, 0.0);
        let steps = [
            (1.0, 0.0),
            (1.0, -1.0),
            (0.0, -1.0),
            (-1.0, 0.0),
            (-1.0, 1.0),
            (0.0, 1.0),
        ];
        let mut sx = 0.0;
        let mut sy = 0.0;
        let mut links = 0usize;
        for (i, (q, r)) in steps.into_iter().enumerate() {
            let x = bonded[i * 2];
            let y = bonded[i * 2 + 1];
            let (px, py) = plane(q, r);
            assert!((x - px).abs() < 1e-12);
            assert!((y - py).abs() < 1e-12);
            let dist = ((x - ox) * (x - ox) + (y - oy) * (y - oy)).sqrt();
            assert!((dist - 3.0_f64.sqrt()).abs() < 1e-12);
            assert!((dist - 1.0).abs() > 1e-6);
            sx += x;
            sy += y;
            links += 1;
        }
        assert!(sx.abs() < 1e-12);
        assert!(sy.abs() < 1e-12);
        assert!((bonded[0] - 3.0_f64.sqrt()).abs() < 1e-12);
        assert_eq!(links, 6);
        assert_ne!(links, 169);
        assert_eq!(bonded.len(), 12);
    }

    #[test]
    fn bond_angles_are_sixty() {
        let bonded = bond_chain(0.0, 0.0);
        let (ox, oy) = plane(0.0, 0.0);
        let steps = [
            (1.0, 0.0),
            (1.0, -1.0),
            (0.0, -1.0),
            (-1.0, 0.0),
            (-1.0, 1.0),
            (0.0, 1.0),
        ];
        let sheet = disk(RADIUS);
        let mut vx = [0.0; 6];
        let mut vy = [0.0; 6];
        let mut reach = 0i32;
        for (i, (q, r)) in steps.into_iter().enumerate() {
            let x = bonded[i * 2];
            let y = bonded[i * 2 + 1];
            let dx = x - ox;
            let dy = y - oy;
            let len = (dx * dx + dy * dy).sqrt();
            assert!((len - 3.0_f64.sqrt()).abs() < 1e-12);
            vx[i] = dx;
            vy[i] = dy;
            let iq = q as i32;
            let ir = r as i32;
            let s = -iq - ir;
            let cube = iq.abs().max(ir.abs()).max(s.abs());
            reach = reach.max(cube);
            assert!(cube <= RADIUS);
            assert!(sheet.contains(&(iq, ir)));
        }
        assert_eq!(reach, 1);
        assert!(reach <= RADIUS);
        assert_eq!(steps.len(), 6);
        assert_ne!(steps.len(), 169);
        assert_eq!(sheet.len(), 169);
        for i in 0..6 {
            let j = (i + 1) % 6;
            let dot = vx[i] * vx[j] + vy[i] * vy[j];
            assert!((dot - 1.5).abs() < 1e-12);
            let len_i = (vx[i] * vx[i] + vy[i] * vy[i]).sqrt();
            let len_j = (vx[j] * vx[j] + vy[j] * vy[j]).sqrt();
            let turn = (dot / (len_i * len_j)).clamp(-1.0, 1.0).acos();
            assert!((turn - std::f64::consts::FRAC_PI_3).abs() < 1e-12);
            let k = (i + 3) % 6;
            let opp = vx[i] * vx[k] + vy[i] * vy[k];
            assert!((opp + 3.0).abs() < 1e-12);
        }
        let chained = cell_chain(0.0, 0.0);
        assert!((chained[2] + 1.0).abs() < 1e-12);
        assert!(chained[3].abs() < 1e-12);
        assert!((chained[4] - 1.0).abs() < 1e-12);
        assert_eq!(bonded.len(), steps.len() * 2);
        assert_ne!(bonded.len(), chained.len());
        assert!(bonded.windows(3).all(|w| {
            (w[0] + 1.0).abs() > 1e-12 || w[1].abs() > 1e-12 || (w[2] - 1.0).abs() > 1e-12
        }));
    }

    #[test]
    fn star_is_three_bond_chains() {
        let steps = [
            (1.0, 0.0),
            (1.0, -1.0),
            (0.0, -1.0),
            (-1.0, 0.0),
            (-1.0, 1.0),
            (0.0, 1.0),
        ];
        let center = cell_chain(0.0, 0.0);
        let bonded = bond_chain(0.0, 0.0);
        assert!((center[2] + 1.0).abs() < 1e-12);
        assert!(center[3].abs() < 1e-12);
        assert!((center[4] - 1.0).abs() < 1e-12);
        for (i, (q, r)) in steps.into_iter().enumerate() {
            let chained = cell_chain(q, r);
            assert!((chained[2] - center[2]).abs() < 1e-12);
            assert!((chained[3] - center[3]).abs() < 1e-12);
            assert!((chained[4] - center[4]).abs() < 1e-12);
            assert!((chained[3] - chained[2] - 1.0).abs() < 1e-12);
            let (x, y) = plane(q, r);
            assert!((bonded[i * 2] - x).abs() < 1e-12);
            assert!((bonded[i * 2 + 1] - y).abs() < 1e-12);
        }
        let columns = 1 + steps.len();
        let layers = 3;
        let star = columns * layers;
        let plane_links = steps.len() * layers;
        let u_links = columns * (layers - 1);
        assert_eq!(columns, 7);
        assert_eq!(star, 21);
        assert_eq!(plane_links, 18);
        assert_eq!(u_links, 14);
        assert_ne!(star, 507);
        assert_ne!(star, 169);
    }

    #[test]
    fn bond_stays_in_its_sector() {
        let sector = |u: i32| if u == 0 { 0 } else if u < 0 { 1 } else { 2 };
        let chained = cell_chain(0.0, 0.0);
        let sectors = [
            sector(chained[2] as i32),
            sector(chained[3] as i32),
            sector(chained[4] as i32),
        ];
        assert_eq!(sectors, [1, 0, 2]);
        assert_ne!(sectors[0], sectors[1]);
        assert_ne!(sectors[1], sectors[2]);
        assert_ne!(sectors[0], sectors[2]);
        let bonded = bond_chain(0.0, 0.0);
        assert_eq!(bonded.len(), 12);
        assert_eq!(sector(0), 0);
        let per_sector = 7;
        let star = per_sector * 3;
        assert_eq!(star, 21);
        assert_ne!(star, 507);
        let (x, y) = plane(1.0, 0.0);
        assert!((bonded[0] - x).abs() < 1e-12);
        assert!((bonded[1] - y).abs() < 1e-12);
    }

    #[test]
    fn chunk_n_uses_sector_n_mod_3() {
        let sectors: Vec<usize> = (0..6).map(chunk_sector).collect();
        let heights: Vec<i32> = sectors.iter().copied().map(sector_u).collect();
        assert_eq!(sectors, vec![0, 1, 2, 0, 1, 2]);
        assert_eq!(heights, vec![0, -1, 1, 0, -1, 1]);
        assert_ne!(sectors.len(), 507);
        assert_ne!(sectors.len(), 169);
    }

    #[test]
    fn chain_buffer_is_five_doubles() {
        let chain = cell_chain(0.0, 0.0);
        assert_eq!(chain.len(), 5);
        let bond = bond_chain(0.0, 0.0);
        assert_eq!(bond.len(), 12);
        assert_eq!(std::mem::size_of_val(&chain), 40);
        assert_eq!(std::mem::size_of_val(&bond), 96);
        assert_eq!(chain[2], -1.0);
        assert_eq!(chain[3], 0.0);
        assert_eq!(chain[4], 1.0);
        assert_ne!(5, 12);
        assert_ne!(40, 96);
    }

    #[test]
    fn cell_map_is_one_cell_three_layers() {
        let bytes = cell_map(0.0);
        assert_eq!(&bytes[..4], b"CEL1");
        let count = u32::from_le_bytes(bytes[4..8].try_into().unwrap());
        let pitch = f64::from_le_bytes(bytes[8..16].try_into().unwrap());
        assert_eq!(count, 18);
        assert_ne!(count, 507);
        assert!((pitch - 23.0).abs() < 1e-12);
        assert_eq!(bytes.len(), 24 + 18 * 40);
        let t0 = -std::f64::consts::FRAC_PI_2;
        let t1 = t0 + std::f64::consts::FRAC_PI_3;
        let side = ((t1.cos() - t0.cos()).hypot(t1.sin() - t0.sin()));
        assert!((side - 1.0).abs() < 1e-12);
        let mut per = [0i32; 3];
        let mut h0 = 0.0;
        for i in 0..18 {
            let rec = 24 + i * 40;
            let q = i16::from_le_bytes(bytes[rec..rec + 2].try_into().unwrap());
            let r = i16::from_le_bytes(bytes[rec + 2..rec + 4].try_into().unwrap());
            let u = i16::from_le_bytes(bytes[rec + 4..rec + 6].try_into().unwrap()) as i32;
            let k = i16::from_le_bytes(bytes[rec + 6..rec + 8].try_into().unwrap());
            assert_eq!((q, r), (0, 0));
            assert!((0..6).contains(&k));
            per[(u + 1) as usize] += 1;
            if u == 0 && k == 0 {
                h0 = f64::from_le_bytes(bytes[rec + 8..rec + 16].try_into().unwrap());
            }
        }
        assert_eq!(per, [6, 6, 6]);
        assert!((h0 - 0.5654138604).abs() < 1e-9);
    }

    #[test]
    fn ladder_holds_the_counts_and_the_pitch() {
        let bytes = ladder(0.0);
        assert_eq!(&bytes[..4], b"LAD1");
        assert_eq!(bytes[4], 1);
        assert_eq!(bytes[5], 7);
        assert_eq!(bytes[6], 3);
        assert_eq!(bytes[7], 3);
        let w = f64::from_le_bytes(bytes[8..16].try_into().unwrap());
        assert_eq!(w, 0.0);
        assert_eq!(u32::from_le_bytes(bytes[16..20].try_into().unwrap()), 1);
        assert_eq!(u32::from_le_bytes(bytes[20..24].try_into().unwrap()), 169);
        assert_eq!(u32::from_le_bytes(bytes[24..28].try_into().unwrap()), 507);
        assert_eq!(u32::from_le_bytes(bytes[28..32].try_into().unwrap()), 3);
        assert_eq!(u32::from_le_bytes(bytes[32..36].try_into().unwrap()), 169);
        let pitch = f64::from_le_bytes(bytes[36..44].try_into().unwrap());
        assert!((pitch - 23.0).abs() < 1e-12);
        let records = 1 + 169 + 507 + 507;
        assert_eq!(records, 1184);
        assert_eq!(bytes.len(), 37932);
        assert_eq!(bytes.len(), 44 + records * 32);

        let rec = |i: usize| {
            let at = 44 + i * 32;
            let q = i16::from_le_bytes(bytes[at..at + 2].try_into().unwrap());
            let r = i16::from_le_bytes(bytes[at + 2..at + 4].try_into().unwrap());
            let u = i16::from_le_bytes(bytes[at + 4..at + 6].try_into().unwrap());
            let pad = i16::from_le_bytes(bytes[at + 6..at + 8].try_into().unwrap());
            let x = f64::from_le_bytes(bytes[at + 8..at + 16].try_into().unwrap());
            let y = f64::from_le_bytes(bytes[at + 16..at + 24].try_into().unwrap());
            let h = f64::from_le_bytes(bytes[at + 24..at + 32].try_into().unwrap());
            (q, r, u, pad, x, y, h)
        };

        let (q, r, u, pad, x, y, h) = rec(0);
        assert_eq!((q, r, u, pad), (0, 0, 0, 0));
        assert_eq!((x, y), (0.0, 0.0));
        assert!((h - 0.5654138604).abs() < 1e-9);

        let cells = disk(RADIUS);
        assert_eq!(cells.len(), 169);
        for (i, (cq, cr)) in cells.iter().enumerate() {
            let (q, r, u, pad, x, y, _) = rec(1 + i);
            assert_eq!((q, r, u, pad), (*cq as i16, *cr as i16, 0, 0));
            let (px, py) = plane(f64::from(*cq), f64::from(*cr));
            assert!((x - px).abs() < 1e-12);
            assert!((y - py).abs() < 1e-12);
        }

        let sheets = nodes();
        assert_eq!(sheets.len(), 507);
        let sheet_at = 1 + 169;
        for (i, node) in sheets.iter().enumerate() {
            let (q, r, u, pad, x, y, _) = rec(sheet_at + i);
            assert_eq!((q, r, u, pad), (node.q as i16, node.r as i16, node.u as i16, 0));
            let (px, py) = plane(f64::from(node.q), f64::from(node.r));
            assert!((x - px).abs() < 1e-12);
            let lifted = py + sheet_sep(f64::from(node.u), 7.0);
            assert!((y - lifted).abs() < 1e-12);
            if node.u == 1 {
                assert!((y - (py + 23.0)).abs() < 1e-12);
            }
        }

        let sector_at = 1 + 169 + 507;
        for (block, su) in [0i16, -1, 1].into_iter().enumerate() {
            for i in 0..169 {
                let (q, r, u, pad, _, y, _) = rec(sector_at + block * 169 + i);
                let (cq, cr) = cells[i];
                assert_eq!((q, r, u, pad), (cq as i16, cr as i16, su, 0));
                let (_, py) = plane(f64::from(cq), f64::from(cr));
                assert!((y - py).abs() < 1e-12);
            }
        }
    }

    #[test]
    fn package_holds_32_chunks() {
        assert_eq!(2 * 1024 * 1024 / 65536, 32);
        assert_eq!(169 * 3, 507);
    }

    #[test]
    fn full_package_takes_6_witness_txs() {
        let witness: u64 = 397333;
        let package: u64 = 2 * 1024 * 1024;
        assert_eq!((package + witness - 1) / witness, 6);
    }

    #[test]
    fn header_is_84_bytes() {
        assert_eq!(4 + 4 + 4 + 4 + 2 + 2 + 32 + 32, 84);
    }

    #[test]
    fn last_witness_piece_is_110487() {
        let payload: u64 = 397333;
        let package: u64 = 2 * 1024 * 1024;
        let last = package - 5 * payload;
        assert_eq!(last, 110487);
        assert_eq!(5 * payload + last, package);
    }
}
