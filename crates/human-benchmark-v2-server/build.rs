use std::fs;
use std::path::Path;

fn main() {
    println!("cargo:rerun-if-changed=../../web/dist");
    let dist_dir = Path::new("../../web/dist");
    let index = dist_dir.join("index.html");
    if !index.exists() {
        let _ = fs::create_dir_all(dist_dir);
        let _ = fs::write(
            &index,
            "<!doctype html><html><body><h1>Human Benchmark v2 API Ready</h1><p>Build frontend assets with <code>cd web && npm install && npm run build</code> or run <code>./scripts/build.sh</code>.</p></body></html>",
        );
    }
}
