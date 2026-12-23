# Style guide

## The voice, in one paragraph

Two registers, cut against each other. The first is slow and contemplative: long silences, rooms that seem to remember, water on every surface, objects looked at for too long, time felt as weight, questions that are not answered, a place that rearranges itself around the one who walks it. The second is pulp serial: titled chapters told out of order with on-screen cards, long digressive banal small talk (vending machine coffee, umbrella margins, the correct way to fall down) that turns menacing, sudden violence after talk, an unreliable chronology the player slowly re-sorts, and ordinary objects that change meaning every time they return. The tone is deadpan, dry, corporate, a little weird. It is science fiction only.

## When the story changes

Through Sector II, let K-04 investigate material harm. A hospital loses its reserve power. Someone bills three districts for the same delivery. Give witnesses reasons to speak or keep quiet. High trust, repeated deaths and friction cannot bring the reveal forward.

In Sector III, let the evidence get personal. Ysolde has the dimensions of K-04’s room. Lucius knows where to kneel. Sector IV connects those clues to the handwriting at 04:04. Sector V lets the people involved explain what they stand to lose if the rain stops.

## Rules

1. **Deadpan.** Nobody in Collex knows they are funny. Euphemism is corporate ("returned to inventory", "provisioned", "omit").
2. **Silence is a line.** A stage direction that lets a pause happen is as important as dialogue. Use `#mood:hold`, `#mood:hush`, `#mood:void` on the lines that should hang.
3. **Small talk first, menace second.** A banal digression runs long enough that the player relaxes. The turn comes in one short line.
4. **Violence is sudden, short, tidy and apologetic.** No gore. Characters apologise before hitting. Fallen actors lie flat and write on their clipboards. Fallen enemies dissolve into grey staging foam.
5. **Never answer a question that the story has taught the player to ask.** Give a detail next to the answer.
6. **A recurring object must change meaning.** See `motifs.md`.
7. **No references to existing works, people, films, shows, franchises or games**, and no quotations. Everything here is invented.
8. **No music in the text.** The owner's loops play outside the fiction. Sound in the story is rain, steps, machines, water, voices, clipboards, the stamp.
9. **Plain English, short sentences.** No dialect, no slang that dates.

## Tagging

Every content line and every choice carries exactly one `#line:<id>`. The id is assigned by `node scripts/story-build.mjs --assign` as `<knot>_<nnn>`; never reuse or renumber an existing id (translations and saves refer to it).

| Tag | Meaning | Example |
|---|---|---|
| `#line:<id>` | stable id (required, unique) | `#line:chapter_02_011` |
| `#speaker:<id>` | who speaks; `stage` for narration; `telescreen`, `intercom` for broadcast voices; `titlecard` for card lines | `#speaker:merchant` |
| `#card:<text>` | title card text, on the first line of a chapter | `#card:CHAPTER TWO: THE FOURTH COFFEE` |
| `#sfx:<name>` | an optional sound cue: `slate`, `stamp`, `crack`, `clank`, `glass`, `static`, `rain_hush`, `flood`, `click`, `sfx` names are free to extend | `#sfx:slate` |
| `#mood:<name>` | `hush`, `hold`, `void` | `#mood:hold` |

For a choice the id goes inside the brackets: `* [Ask about the umbrellas. #line:chapter_02_020]`. The reply text, if any, is a normal line with its own tag.

## Ink conventions

- Text lines never end with a colon (the lint reads a trailing colon as a branch header).
- Choices always have a `[label]`. Do not use a choice without brackets.
- Never write `//` inside a line; it begins a comment. Write `\/\/` if a chyron needs it.
- A knot visited by the game ends in `-> DONE`, never `-> END`.
- Conversation menus loop with once-only `*` choices and always have an exit; a path through a chapter must end.
- A choice that sits inside a conditional block does not stop the flow after the block; put it in its own stitch and divert (see `ch16_obedient`).
- Alternation inside barks uses `{shuffle: ... }` (for varied one-liners) or `{stopping: ... }` (for ordered ones); the game sets the ink random seed so results are deterministic.

## Adding a line or a chapter

1. Write the text in the right file.
2. `npm run story:build -- --assign` (gives ids, lints, compiles, writes `public/story/collex.json`).
3. If it is a new chapter: add its row to `src/game/story/table.ts` and its unlock rule to `chapter_ready` and `story_index` in `globals.ink`, then the row in `chapters.md`.
4. `npx vitest run tests/unit/story`.
