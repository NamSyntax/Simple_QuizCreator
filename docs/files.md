# Deck files and recovery

Use **Export → Flipmark JSON** to move a deck. Both formats contain the correct choices. Neither carries practice history. Keep answer keys away from any assessment where they must remain private.

## JSON

```json
{
  "format": "flipmark/1",
  "title": "Field notes",
  "questions": [
    {
      "prompt": "Which is larger?",
      "choices": ["Mars", "Jupiter"],
      "answer": 1,
      "explanation": "Jupiter is the largest planet in the Solar System."
    }
  ]
}
```

`answer` is a zero-based integer. The second choice is `1`. An explanation is optional. Extra properties are discarded. Keep a copy of the original if other tools add metadata.

## Legacy text

The original reader consumes a decimal count followed by four lines per question. The lines are the prompt, choice A, choice B and the correct letter.

```text
1
Which is larger?
Mars
Jupiter
B
```

Export uses LF endings, uppercase keys and UTF-8. The original C++ reader on Linux keeps the carriage return in a CRLF answer key, which changes the score. The importer also accepts CRLF, CR, a UTF-8 byte order mark and lowercase keys. Convert old Windows files to UTF-8 with the correct original encoding first. Legacy exports omit the title and explanations. They are available only for questions with exactly two choices.

## Import checks

- Use one plain-text line per field. Flipmark trims surrounding whitespace. Titles can have 80 UTF-16 code units, prompts and explanations 600 each, choices 200 each. Every question needs two to four distinct nonempty choices.
- A file may contain up to 8 MiB and 500 questions. The destination also has a 500-question limit. A file with zero questions adds nothing.
- Preview the first three additions and the total skipped. The comparison preserves case, normalizes Unicode to NFC and collapses repeated spaces. The prompt and unordered choices identify a question. Matching answer text and explanation make it a duplicate.
- An identical question with a different answer or explanation blocks the entire merge. Check the reported question number. Fix the file or give it a new deck. A conflict within one file must be resolved in that file.
- Imported text is rendered as text. HTML, remote scripts and inline media are unsupported.

## Recovery

| Symptom                                 | Next action                                                                                                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I deleted the wrong deck                | Choose **Undo last change** before another save, practice action or reload.                                                                                                    |
| I see a different library               | Check the browser profile, scheme, host and port. Use the printed address, including `127.0.0.1`. Export JSON in the old profile to move content.                              |
| Another tab changed the library         | Copy the unsaved text, reload and reapply it. The stale write did not replace the other tab’s work.                                                                            |
| The browser reports a temporary session | Storage is inaccessible or unreadable. Export current edits before leaving. Reopen in the original profile with site storage enabled. Flipmark leaves existing data untouched. |
| A save fails                            | Keep the tab open. Copy the edited fields, export saved decks, check disk space and retry.                                                                                     |
| I cleared site data                     | Use **Import** to restore saved JSON files. There is no server copy.                                                                                                           |

Setting `FLIPMARK_PORT=0` picks a free port on each launch. Use a stable port for daily study. With storage blocked, Flipmark requests a browser warning when leaving a changed session. A browser can suppress that warning, so export before leaving.

The application stores plain study data in the browser. Use a trusted computer and browser profile. A different process serving the same address could access site storage if you open that page. Stop the launcher when you finish.
