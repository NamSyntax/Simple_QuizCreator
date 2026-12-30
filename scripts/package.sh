#!/usr/bin/env bash
# Build an archive for this Linux host, using the same inputs as the tested binary.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
release="$work/flipmark"
mkdir -p "$release/licenses"
cp target/release/flipmark examples/field-notes.txt "$release/"
cp docs/licenses/*.txt "$release/licenses/"
cp node_modules/svelte/LICENSE.md "$release/licenses/Svelte.md"
host=$(rustc -vV | sed -n 's/^host: //p')
cargo metadata --locked --format-version=1 --filter-platform "$host" |
  python3 -c '
import json, pathlib, sys
for package in json.load(sys.stdin)["packages"]:
    if not package["source"]:
        continue
    base = pathlib.Path(package["manifest_path"]).parent
    files = sorted(base.glob("LICENSE*"))
    if not files:
        raise SystemExit("Missing attribution for " + package["name"])
    for path in files:
        print(package["name"], package["version"], path.name)
        print(path.read_text())
' > "$release/licenses/Rust.txt"
cat > "$release/START.txt" <<'EOF'
Run ./flipmark from a Linux terminal. Leave it running and open the address
it prints in your browser. Press Ctrl+C to stop the server.

Use Import to try field-notes.txt. Practice a round and retry the questions
you missed. Decks and answers are saved in this browser at this address.
Export your decks as JSON before switching browsers or clearing site data.
Both export formats include answer keys. Only use the app for self-study.
EOF
name="flipmark-$host.tar.gz"
tar -C "$work" -czf "target/$name" flipmark
(cd target && sha256sum "$name" > "$name.sha256" && sha256sum --check "$name.sha256")
echo "Created target/$name and target/$name.sha256"
