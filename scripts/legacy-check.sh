#!/usr/bin/env bash
# Exercise the unmodified C++ reader against a round trip through Flipmark.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git archive 6fa2e9a17f0445b2eabb8e4081a81ef530a9e321 Simple_QuizCreator | tar -x -C "$tmp"
g++ -std=c++17 "$tmp"/Simple_QuizCreator/*.cpp -o "$tmp/quiz"
cp examples/field-notes.txt "$tmp/fixture.txt"
(cd "$tmp" && printf '4\nfixture.txt\n5\nold.txt\n0\n' | timeout 5 ./quiz >/dev/null)
CHECK_DIR="$tmp" node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
import { parse, toLegacy } from './src/format.ts';
const dir = process.env.CHECK_DIR;
const deck = parse(readFileSync(dir + '/old.txt', 'utf8'), 'old.txt');
writeFileSync(dir + '/export.txt', toLegacy(deck));
JS
cmp "$tmp/fixture.txt" "$tmp/export.txt"
(cd "$tmp" && printf '4\nexport.txt\n7\nB\nA\n0\n' | timeout 5 ./quiz > grading.log)
test "$(grep -c 'answered CORRECTLY' "$tmp/grading.log")" -eq 2
echo 'C++ → Flipmark → C++ passed. Two answers correct.'
