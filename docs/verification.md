# Linux verification

Run `pnpm install --frozen-lockfile` at the repository root. Install the Playwright browsers and their system dependencies on a supported Linux host, then run the same checks as CI.

```sh
pnpm exec playwright install --with-deps --only-shell chromium firefox webkit
ALL_BROWSERS=1 pnpm verify
```

[Browser tests](../tests/workflows.spec.mjs) launch the compiled Linux binary on port 4377. Set `TEST_PORT` if the port is occupied. The runner uses fresh browser contexts and keeps traces of failures in `test-results/`.

| Area             | What to check                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First use        | Start the sample, miss one question, refresh during feedback and retry only the miss.                                                                         |
| Repeated use     | Author a Vietnamese question, add a third option, search, edit, delete and undo. Reorder questions, pause, then cancel or confirm a restart.                  |
| Moving data      | Preview a truncated file and a conflicting answer. Export a merged deck in both formats. Preserve angle brackets as text.                                     |
| Failure handling | Open two tabs and try to overwrite a newer save. Block storage at 320 CSS pixels wide. The warning should remain visible and the current session should work. |
| Host boundary    | Check for unexpected requests, console errors, unknown asset paths and rejected POSTs.                                                                        |

The [Node tests](../tests/domain.test.mjs) cover import limits, answer keys, duplicates, progress validation and state transitions. Rust tests exercise host matching and embedded paths. The browser checks do not constitute an accessibility audit. A release review should also check focus order, screen-reader announcements, zoom and reduced motion.

## Measurements

After `pnpm build` and the Chromium installation, run the measurement script from the repository root. Pass `--screenshots` only when refreshing the two README images.

```sh
node scripts/measure.mjs
```

One local Linux x86-64 run used an AMD Ryzen 9 8945HX, Node 24.24.0 and headless Chromium 161.0.8219.4. The release binary occupied 1,261,344 bytes. The [script](../scripts/measure.mjs) opens seven fresh browser contexts against one running local process.

| Interval                                                       | Seven samples in milliseconds     | Median |
| -------------------------------------------------------------- | --------------------------------- | -----: |
| Navigation until Start practice is visible and fonts are ready | 66, 49, 55, 58, 60, 51, 51        |  55 ms |
| Confirm import until the 500th question heading is in the DOM  | 260, 266, 277, 272, 278, 275, 287 | 275 ms |

These timings include Playwright overhead. They exclude browser and server startup. Import timing starts after parsing the preview and ends before any guarantee of final paint. The fixture uses short synthetic questions. Long questions, many decks and slower storage can change the results.

## Original reader

A full Git clone, Node.js 24, GNU tar, coreutils and g++ are enough for this optional compatibility check.

```sh
./scripts/legacy-check.sh
```

The script compiles the unmodified C++ sources from the original Git commit. The 2023 program saves the two-question fixture, Flipmark re-exports it, and the C++ program grades the result on Linux. The returned file must match the fixture byte for byte and both answers must score correctly. The old console program is only used in a temporary directory. This check does not run the original Windows binary.
