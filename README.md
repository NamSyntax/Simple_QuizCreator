# Flipmark

**You missed two questions out of twenty. Can you practice just those two before class?**

Open a deck, check each answer and choose **Retry missed** after the last question. Close the tab halfway through and you can pick up at the same explanation. Flipmark runs on your Linux computer, including when you’re offline.

![Flipmark showing the Moonwatching deck, practice controls and the first questions](docs/library.png)

## Run on Linux

If you have the [Linux package](#build-a-linux-package), extract it and run `./flipmark` from the extracted directory. The executable includes the interface, fonts and examples. Keep the terminal open and visit [127.0.0.1:4277](http://127.0.0.1:4277/). Press Ctrl+C to stop.

To build from source, install a C linker, [rustup](https://rustup.rs/), Node.js 24 and pnpm 11.25.0. From the repository root, run the following commands. The first build downloads dependencies.

```sh
rustup toolchain install --no-self-update
pnpm install --frozen-lockfile
pnpm build
./target/release/flipmark
```

If port 4277 is busy, try `FLIPMARK_PORT=4278 ./target/release/flipmark`. **Each browser profile and address has a separate library.** Return to the same port to access saved decks.

## Try a round

<img src="docs/feedback.png" width="230" align="right" alt="A missed question on a phone-sized screen, with the correct choice and an explanation of lunar phases">

1. In **Moonwatching**, choose **Start practice**. Leave shuffle off for this example.
2. Pick **A** for the first question and press **Enter**. You’ll see why Earth’s shadow doesn’t account for the phases of the Moon.
3. Reload the page. The explanation stays open. Press **Enter** to continue, or choose **Back to deck** to pause.
4. Finish the six questions. Compare your answers with the key and choose **Retry missed** for a shorter round.

You can also study Vietnamese phrases or everyday percentages. Each deck keeps its latest round. Starting a new one replaces the old result. A retry score covers only the questions in that retry.

**Keyboard controls** — Use A–D to choose, Enter to check or continue and Escape to leave an active question. Tab and Space work with the buttons. Flipmark also respects reduced motion.

<br clear="right">

## Bring your own questions

Choose **New deck**, name it and add a question. Enter two to four distinct options, mark one correct answer and explain why. Expand a question in the library to inspect its key, move it or delete it. Search includes answer choices and explanations.

Try **Import** with [field-notes.txt](examples/field-notes.txt). The preview shows two questions. Import the same file into that deck again and both will be counted as duplicates. If you change a key, Flipmark stops the merge and identifies the conflict.

| What you want to keep                                       | Export format   |
| ----------------------------------------------------------- | --------------- |
| Title, questions, choices, correct answers and explanations | Flipmark JSON   |
| Questions with exactly two choices and their answer keys    | Legacy A/B text |

**Keep an exported copy.** Clearing browser data can remove your decks. Export files contain answer keys and omit practice progress. Use Flipmark for self-study. See [file formats, limits and recovery](docs/files.md).

## How it works

![A local launcher serves the browser. The editor validates files and the practice loop saves each checked answer in IndexedDB.](docs/architecture.svg)

[Editable Excalidraw diagram](docs/architecture.excalidraw) · [Product research, decisions and roadmap](docs/design.md)

The [Rust launcher](src/main.rs) serves embedded files on loopback. The [Svelte interface](src/App.svelte) reads your chosen file locally. [Import rules](src/format.ts) validate every record before a merge. The [study module](src/study.ts) checks answers and constructs the next round. [IndexedDB storage](src/storage.ts) rejects stale saves from another tab.

## Development and verification

Use `pnpm dev` for UI work. The development server has its own library. Rebuild with `pnpm build` before testing the Linux executable.

```sh
pnpm exec playwright install --only-shell chromium
pnpm verify
```

This builds the binary, checks formatting, runs Svelte and TypeScript diagnostics, runs Clippy, and executes Rust, Node and browser tests. The [Linux workflow](.github/workflows/verify.yml) also checks Firefox and WebKit. See the [verification notes and measurements](docs/verification.md).

### Build a Linux package

```sh
pnpm package
(cd target && sha256sum --check flipmark-*.tar.gz.sha256)
```

The [packaging script](scripts/package.sh) uses Bash, Python 3 and GNU tar. It writes a host-specific archive and checksum to `target/`. The archive includes a startup guide, the example file and third-party notices.

## Project history

I wrote [Simple Quiz Creator](https://github.com/NamSyntax/Simple_QuizCreator/tree/6fa2e9a17f0445b2eabb8e4081a81ef530a9e321) as an undergraduate Object-Oriented Programming assignment in C++. Flipmark keeps its A/B file format. The Linux launcher, editor, explanations and missed-question rounds came later.

The starter deck draws on [NASA’s Moon phases guide](https://science.nasa.gov/moon/moon-phases/). Flipmark bundles [Plus Jakarta Sans](docs/licenses/PlusJakartaSans.txt) and [Lucide icons](docs/licenses/Lucide.txt).

**Author** [NamSyntax](https://github.com/NamSyntax) · [namsyntax@gmail.com](mailto:namsyntax@gmail.com) · **Student ID** `20H1120232`
