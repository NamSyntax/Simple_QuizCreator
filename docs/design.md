# From a console quiz to a study tool

## The job

A learner has twenty questions from an old revision sheet. They have time for one pass before class and want to return to the four questions they missed on the train. A classmate sends a second copy with two answers changed. Can they merge it without losing the first key?

This is a design scenario. The evidence below comes from code, published product documentation and research. It does not establish demand or learning gains for Flipmark.

## What survived the first version

The [original C++ project](https://github.com/NamSyntax/Simple_QuizCreator/tree/6fa2e9a17f0445b2eabb8e4081a81ef530a9e321) separated the console menu, a topic and one question.

| Original behavior                                                                                                                                                                                 | What could go wrong                                                                                           | Decision                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [Quiz](https://github.com/NamSyntax/Simple_QuizCreator/blob/6fa2e9a17f0445b2eabb8e4081a81ef530a9e321/Simple_QuizCreator/Quiz.cpp) read four lines and compared a typed letter with the answer key | Invalid keys survived import. Learners got a verdict without a reason.                                        | Keep A/B files, validate the key and let the author explain each answer.        |
| [QuizTopic](https://github.com/NamSyntax/Simple_QuizCreator/blob/6fa2e9a17f0445b2eabb8e4081a81ef530a9e321/Simple_QuizCreator/QuizTopic.cpp) appended records as it read them                      | A short file could leave incomplete questions. Deduplication ignored the correct key.                         | Parse first, preview the destination and reject conflicting keys before saving. |
| [The menu](https://github.com/NamSyntax/Simple_QuizCreator/blob/6fa2e9a17f0445b2eabb8e4081a81ef530a9e321/Simple_QuizCreator/Simple_QuizCreator.cpp) kept one topic in memory                      | Creating a topic cleared the old one. Option 6 fell through to option 7, starting a quiz after deduplication. | Separate editing from practice. Keep multiple decks and an undo step.           |

The Visual Studio solution, project metadata and C++ executable sources remain in the linked commit. The new build drops the Windows toolchain, raw pointer allocation and a second copy of the application.

## Three directions considered

| Direction                                | Useful outcome                                                                                                         | Cost or gap                                                                                              | Decision                                                                     |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Rust terminal editor and file checker    | A scriptable converter for existing question banks                                                                     | The learner would still need a separate review UI for long questions and explanations.                   | Retain the import checks. Defer a standalone CLI until batch work is common. |
| Local quiz library with targeted retries | One person can import a sheet, check answers, close the browser and pick up at the same explanation later.             | No cross-device sync. The user has to export a copy before moving to another computer.                   | Build this first. It closes the loop from authoring to reviewing a mistake.  |
| A classroom without a cloud account      | One Linux laptop hosts a live quiz over a local network. Teams compare conflicting answers and vote on an explanation. | Shared hosts need joining rules, moderation, an authoritative key, reconnect logic and privacy controls. | A separate experiment. Keep the current listener on loopback.                |

## What informed the decision

- [Anki's text importer](https://docs.ankiweb.net/manual/importing/text-files) previews field mappings and can update notes using an identifier. Our older files lack identifiers. Flipmark compares the prompt and choice texts so a reordered answer can still match.
- [Moodle's Aiken format](https://docs.moodle.org/405/en/Aiken_format) makes multiple-choice content readable with explicit option labels. The old C++ reader expects unlabeled positional lines. Its exact A/B layout stays separate from the richer [JSON format](files.md).
- [Wayground's live and assigned sessions](https://help.wayground.com/support/solutions/articles/158000404965-what-s-the-difference-between-live-and-assigned-hw-sessions-) address scheduling and group participation. Here a learner can stop mid-question and return to a private session with no join code.
- [McDermott and colleagues](https://pdf.retrievalpractice.org/guide/McDermott_etal_2014_JEPA.pdf) studied classroom quizzing with feedback. [Retrieval Practice's feedback guide](https://www.retrievalpractice.org/feedback) emphasizes explaining why an answer was correct. This informed the separate check and continue steps. An immediate retry tells you how the retry went. It cannot demonstrate long-term retention.

## Engineering choices

Rust embeds the complete production UI in one Linux executable. The listener has an exact asset map and needs no writable app directory. A browser supplies native dialogs, file selection, a keyboard model and responsive layouts. Svelte and TypeScript keep the editor and the pure [grading rules](../src/study.ts) in one runtime. Writing a second grader in Rust would introduce a second definition of correctness.

A [single IndexedDB read/write transaction](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB) compares a revision before storing the new library. Flipmark only advances the visible question after the write completes. A stale tab keeps its draft and asks for a reload. This simple design rewrites the shelf on each save. A very large library deserves per-deck records and a migration plan before raising the current limit.

One round stores the ordered question indices, checked choices and current position. When checked choices outnumber the position by one, the learner is reading feedback. On reload the UI can restore that exact state. Replacing, removing or moving questions changes those indices, so edits require confirmation before clearing the round. A title change keeps it intact.

## Next decisions

1. **Observe first use.** Give a new learner [the legacy example](../examples/field-notes.txt) and an intentionally conflicting copy. Check whether they can explain why the merge stopped and recover without help. Record the step that caused confusion.
2. **Check repeated use.** Ask returning learners to export a deck, restore it in a new profile and explain which progress followed them. If moving libraries is a frequent obstacle, prototype a versioned whole-library backup with a restore preview.
3. **Test delayed recall.** Offer an optional follow-up with a fresh question several days later. Measure return and first-attempt accuracy separately. Keep answers on the device.
4. **Revisit scale and group play.** Profile many populated decks before changing storage. Only pursue peer sessions if a class actually needs shared live results. Keep any network service opt-in and separate from personal libraries.
