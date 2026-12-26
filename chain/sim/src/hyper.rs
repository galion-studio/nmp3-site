//! 6-6 duoprism pictures.
//! On x86-64 the turn and the perspective divide are hyper.s.
//! On wasm the same formulas run here.

pub const VIEW_W: u32 = 360;
pub const VIEW_H: u32 = 360;
pub const WIRE_W: u32 = 200;
pub const WIRE_H: u32 = 140;

const BRASS: [u8; 3] = [212, 160, 84];
const PAPER: [u8; 3] = [243, 234, 220];
const INK: [u8; 3] = [28, 26, 22];

#[cfg(sim_asm)]
unsafe extern "C" {
    fn sim_spin(x: f64, y: f64, z: f64, w: f64, alpha: f64, beta: f64, out: *mut f64);
    fn sim_divide(x: f64, y: f64, w: f64, dist: f64, out: *mut f64);
}

fn spin(x: f64, y: f64, z: f64, w: f64, alpha: f64, beta: f64) -> [f64; 4] {
    #[cfg(sim_asm)]
    unsafe {
        let mut out = [0.0; 4];
        sim_spin(x, y, z, w, alpha, beta, out.as_mut_ptr());
        return out;
    }
    #[cfg(sim_rust)]
    {
        let (ca, sa) = (alpha.cos(), alpha.sin());
        let x1 = x * ca - z * sa;
        let z1 = x * sa + z * ca;
        let (cb, sb) = (beta.cos(), beta.sin());
        let y1 = y * cb - w * sb;
        let w1 = y * sb + w * cb;
        [x1, y1, z1, w1]
    }
}

fn divide(x: f64, y: f64, w: f64, dist: f64) -> [f64; 2] {
    #[cfg(sim_asm)]
    unsafe {
        let mut out = [0.0; 2];
        sim_divide(x, y, w, dist, out.as_mut_ptr());
        return out;
    }
    #[cfg(sim_rust)]
    {
        let k = dist / (dist - w);
        [x * k, y * k]
    }
}

struct Mark {
    x: f64,
    y: f64,
    wall: bool,
}

fn hex_point(i: usize, j: usize, radius_a: f64, radius_b: f64) -> [f64; 4] {
    let a = std::f64::consts::TAU * i as f64 / 6.0;
    let b = std::f64::consts::TAU * j as f64 / 6.0;
    [
        radius_a * a.cos(),
        radius_a * a.sin(),
        radius_b * b.cos(),
        radius_b * b.sin(),
    ]
}

fn edges() -> Vec<(usize, usize)> {
    let mut out = Vec::with_capacity(72);
    for i in 0..6 {
        for j in 0..6 {
            let n = i * 6 + j;
            out.push((n, ((i + 1) % 6) * 6 + j));
            out.push((n, i * 6 + ((j + 1) % 6)));
        }
    }
    out
}

fn project(p: [f64; 4], alpha: f64, beta: f64, dist: f64, mode: u8) -> [f64; 2] {
    let s = spin(p[0], p[1], p[2], p[3], alpha, beta);
    match mode {
        0 => divide(s[0], s[1], s[3], dist),
        1 => [s[0], s[1]],
        2 => [s[2], s[3]],
        _ => [s[0], s[2]],
    }
}

fn marks(radius_a: f64, radius_b: f64, alpha: f64, beta: f64, dist: f64) -> Vec<Mark> {
    let mut verts = Vec::with_capacity(36);
    for i in 0..6 {
        for j in 0..6 {
            verts.push(hex_point(i, j, radius_a, radius_b));
        }
    }
    let mut out = Vec::with_capacity(108);
    for v in &verts {
        let xy = project(*v, alpha, beta, dist, 0);
        out.push(Mark { x: xy[0], y: xy[1], wall: false });
    }
    for (a, b) in edges() {
        let mut mid = [0.0; 4];
        for k in 0..4 {
            mid[k] = (verts[a][k] + verts[b][k]) / 2.0;
        }
        let xy = project(mid, alpha, beta, dist, 0);
        out.push(Mark { x: xy[0], y: xy[1], wall: true });
    }
    out
}

fn blank(width: u32, height: u32) -> Vec<u8> {
    let mut buf = vec![INK[0]; (width * height * 3) as usize];
    for px in (0..buf.len()).step_by(3) {
        buf[px + 1] = INK[1];
        buf[px + 2] = INK[2];
    }
    buf
}

fn put(buf: &mut [u8], width: u32, height: u32, x: i32, y: i32, rgb: [u8; 3]) {
    if x < 0 || y < 0 || x >= width as i32 || y >= height as i32 {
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

fn hexagon(buf: &mut [u8], width: u32, height: u32, cx: f64, cy: f64, radius: f64, rgb: [u8; 3]) {
    let r = radius.ceil() as i32;
    let x0 = cx.round() as i32;
    let y0 = cy.round() as i32;
    for y in -r..=r {
        for x in -r..=r {
            if in_hex(f64::from(x), f64::from(y), 0.0, 0.0, radius) {
                put(buf, width, height, x0 + x, y0 + y, rgb);
            }
        }
    }
}

fn line(buf: &mut [u8], width: u32, height: u32, x0: i32, y0: i32, x1: i32, y1: i32, rgb: [u8; 3]) {
    let mut x = x0;
    let mut y = y0;
    let dx = (x1 - x0).abs();
    let sx = if x0 < x1 { 1 } else { -1 };
    let dy = -(y1 - y0).abs();
    let sy = if y0 < y1 { 1 } else { -1 };
    let mut err = dx + dy;
    loop {
        put(buf, width, height, x, y, rgb);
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

fn fit(points: &[[f64; 2]], width: u32, height: u32) -> (f64, f64, f64, f64, f64) {
    let mut min_x = f64::INFINITY;
    let mut min_y = f64::INFINITY;
    let mut max_x = f64::NEG_INFINITY;
    let mut max_y = f64::NEG_INFINITY;
    for p in points {
        min_x = min_x.min(p[0]);
        min_y = min_y.min(p[1]);
        max_x = max_x.max(p[0]);
        max_y = max_y.max(p[1]);
    }
    let pad = 12.0;
    let span_x = (max_x - min_x).max(0.001);
    let span_y = (max_y - min_y).max(0.001);
    let scale = ((f64::from(width) - pad * 2.0) / span_x).min((f64::from(height) - pad * 2.0) / span_y);
    let ox = (f64::from(width) - span_x * scale) / 2.0;
    let oy = (f64::from(height) - span_y * scale) / 2.0;
    (min_x, max_y, scale, ox, oy)
}

fn paint_perspective(radius_a: f64, radius_b: f64, alpha: f64, beta: f64, dist: f64) -> Vec<u8> {
    let drawn = marks(radius_a, radius_b, alpha, beta, dist);
    let pts: Vec<[f64; 2]> = drawn.iter().map(|m| [m.x, m.y]).collect();
    let (min_x, max_y, scale, ox, oy) = fit(&pts, VIEW_W, VIEW_H);
    let mut min_px = f64::INFINITY;
    for i in 0..pts.len() {
        for j in (i + 1)..pts.len() {
            let d = ((pts[i][0] - pts[j][0]).powi(2) + (pts[i][1] - pts[j][1]).powi(2)).sqrt();
            if d < min_px {
                min_px = d;
            }
        }
    }
    let radius = (min_px * scale * 0.42).clamp(3.0, 14.0);
    let mut buf = blank(VIEW_W, VIEW_H);
    for mark in drawn.iter().filter(|m| m.wall) {
        let x = ox + (mark.x - min_x) * scale;
        let y = oy + (max_y - mark.y) * scale;
        hexagon(&mut buf, VIEW_W, VIEW_H, x, y, radius * 0.72, PAPER);
    }
    for mark in drawn.iter().filter(|m| !m.wall) {
        let x = ox + (mark.x - min_x) * scale;
        let y = oy + (max_y - mark.y) * scale;
        hexagon(&mut buf, VIEW_W, VIEW_H, x, y, radius, BRASS);
    }
    buf
}

fn paint_wire(radius_a: f64, radius_b: f64, alpha: f64, beta: f64, dist: f64, mode: u8) -> Vec<u8> {
    let mut verts = Vec::with_capacity(36);
    for i in 0..6 {
        for j in 0..6 {
            verts.push(hex_point(i, j, radius_a, radius_b));
        }
    }
    let pts: Vec<[f64; 2]> = verts.iter().map(|v| project(*v, alpha, beta, dist, mode)).collect();
    let (min_x, max_y, scale, ox, oy) = fit(&pts, WIRE_W, WIRE_H);
    let screen = |p: [f64; 2]| -> (i32, i32) {
        (
            (ox + (p[0] - min_x) * scale).round() as i32,
            (oy + (max_y - p[1]) * scale).round() as i32,
        )
    };
    let mut buf = blank(WIRE_W, WIRE_H);
    for (a, b) in edges() {
        let (x0, y0) = screen(pts[a]);
        let (x1, y1) = screen(pts[b]);
        let color = if a / 6 == b / 6 { PAPER } else { BRASS };
        line(&mut buf, WIRE_W, WIRE_H, x0, y0, x1, y1, color);
    }
    buf
}

pub fn render(radius_a: f64, radius_b: f64, alpha: f64, beta: f64, dist: f64) -> Vec<u8> {
    let perspective = paint_perspective(radius_a, radius_b, alpha, beta, dist);
    let wires = [1u8, 2, 3].map(|mode| paint_wire(radius_a, radius_b, alpha, beta, dist, mode));
    let mut out = Vec::with_capacity(20 + perspective.len() + wires.iter().map(Vec::len).sum::<usize>());
    out.extend_from_slice(b"HYP1");
    out.extend_from_slice(&VIEW_W.to_le_bytes());
    out.extend_from_slice(&VIEW_H.to_le_bytes());
    out.extend_from_slice(&WIRE_W.to_le_bytes());
    out.extend_from_slice(&WIRE_H.to_le_bytes());
    out.extend(perspective);
    for wire in wires {
        out.extend(wire);
    }
    out
}

use std::cell::RefCell;

thread_local! {
    static FRAME: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

#[unsafe(no_mangle)]
pub extern "C" fn hyper_len(radius_a: f64, radius_b: f64, alpha: f64, beta: f64, dist: f64) -> i32 {
    let bytes = render(radius_a, radius_b, alpha, beta, dist);
    FRAME.with(|frame| {
        *frame.borrow_mut() = bytes;
        frame.borrow().len() as i32
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn hyper_ptr() -> *const u8 {
    FRAME.with(|frame| frame.borrow().as_ptr())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spin_matches_the_formula() {
        let alpha = 0.2;
        let beta = 1.0;
        let got = spin(1.0, 0.5, -0.25, 0.75, alpha, beta);
        let x1 = 1.0 * alpha.cos() - -0.25 * alpha.sin();
        let z1 = 1.0 * alpha.sin() + -0.25 * alpha.cos();
        let y1 = 0.5 * beta.cos() - 0.75 * beta.sin();
        let w1 = 0.5 * beta.sin() + 0.75 * beta.cos();
        assert!((got[0] - x1).abs() < 1e-12);
        assert!((got[1] - y1).abs() < 1e-12);
        assert!((got[2] - z1).abs() < 1e-12);
        assert!((got[3] - w1).abs() < 1e-12);
    }

    #[test]
    fn divide_matches_the_formula() {
        let got = divide(1.0, -2.0, 0.5, 5.0);
        let k = 5.0 / (5.0 - 0.5);
        assert!((got[0] - k).abs() < 1e-12);
        assert!((got[1] - -2.0 * k).abs() < 1e-12);
    }

    #[test]
    fn a_mark_is_a_hexagon_not_a_square() {
        let mut buf = blank(32, 32);
        hexagon(&mut buf, 32, 32, 16.0, 16.0, 8.0, BRASS);
        let at = |x: i32, y: i32| {
            let i = ((y as u32 * 32 + x as u32) * 3) as usize;
            buf[i..i + 3] == BRASS
        };
        assert!(at(16, 16), "center");
        assert!(at(16, 9), "vertex");
        assert!(!at(8, 8), "square corner");
        assert!(!at(24, 8), "square corner");
        assert!(!at(8, 24), "square corner");
        assert!(!at(24, 24), "square corner");
    }

    #[test]
    fn frame_fits_and_is_not_blank() {
        let bytes = render(1.0, 1.0, 0.2, 1.0, 5.0);
        assert_eq!(&bytes[..4], b"HYP1");
        let view = VIEW_W * VIEW_H * 3;
        let wire = WIRE_W * WIRE_H * 3;
        assert_eq!(bytes.len(), 20 + (view + wire * 3) as usize);
        let panel = &bytes[20..20 + view as usize];
        let brass = panel.chunks(3).filter(|p| *p == BRASS).count();
        let paper = panel.chunks(3).filter(|p| *p == PAPER).count();
        assert!(brass > 30, "points missing");
        assert!(paper > 30, "walls missing");
    }
}
