use std::{env, fs, path::Path};

fn embed(root: &Path, dir: &Path, assets: &mut String) {
    let mut paths = fs::read_dir(dir)
        .expect("Run pnpm build to generate dist/ first.")
        .map(|entry| entry.unwrap().path())
        .collect::<Vec<_>>();
    paths.sort();
    for path in paths {
        let kind = path.symlink_metadata().unwrap().file_type();
        if kind.is_dir() {
            embed(root, &path, assets);
            continue;
        }
        assert!(kind.is_file(), "Only regular assets are supported");
        let mime = match path.extension().and_then(|x| x.to_str()) {
            Some("html") => "text/html; charset=utf-8",
            Some("css") => "text/css; charset=utf-8",
            Some("js") => "text/javascript; charset=utf-8",
            Some("svg") => "image/svg+xml",
            Some("woff2") => "font/woff2",
            Some("txt") => "text/plain; charset=utf-8",
            _ => panic!("Unexpected asset: {}", path.display()),
        };
        let name = format!("/{}", path.strip_prefix(root).unwrap().to_str().unwrap());
        assets.push_str(&format!(
            "{name:?} => Some(({mime:?},include_bytes!({path:?}))),\n"
        ));
    }
}

fn main() {
    println!("cargo::rerun-if-changed=dist");
    let root = env::current_dir().unwrap().join("dist");
    let mut assets = String::from("match path {\n");
    embed(&root, &root, &mut assets);
    assets.push_str("_ => None,\n}");
    fs::write(
        Path::new(&env::var_os("OUT_DIR").unwrap()).join("assets.rs"),
        assets,
    )
    .unwrap();
}
