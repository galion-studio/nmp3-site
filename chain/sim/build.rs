fn main() {
    println!("cargo::rustc-check-cfg=cfg(sim_asm)");
    println!("cargo::rustc-check-cfg=cfg(sim_rust)");
    let target = std::env::var("TARGET").unwrap_or_default();
    if target.contains("wasm32") {
        println!("cargo:rustc-cfg=sim_rust");
        return;
    }
    cc::Build::new().file("space.s").file("hyper.s").compile("spaceasm");
    println!("cargo:rustc-cfg=sim_asm");
}