# Style guide

## The voice, in one paragraph

Two registers, cut against each other. The first is slow and contemplative: long silences, rooms that seem to remember, water on every surface, objects looked at for too long, time felt as weight, questions that are not answered, a place that rearranges itself around the one who walks it. The second is pulp serial: titled chapters told out of order with on-screen cards, long digressive banal small talk (vending machine coffee, umbrella margins, the correct way to fall down) that turns menacing, sudden violence after talk, an unreliable chronology the player slowly re-sorts, and ordinary objects that change meaning every time they return. The tone is deadpan, dry, corporate, a little weird. It is science fiction only.

## Human voice

Owner, 24 December 2026: the conversations were far too cold and technical. The staging stays deadpan and slightly off. The people in it do not talk like their equipment.

1. **Speak to him first.** They notice how he looks, ask, remember what he said last time, get tired, worry, change the subject. The work comes second.
2. **Put a thing in the line.** A wet sleeve, a cup gone cold, rain in the vents. At most one technical term per line, and only one that a person at that job would say aloud.
3. **Talk, not a report.** Contractions, uneven sentences, a thought left unfinished. If a line would fit on a label, rewrite it.
4. **Kindness is small and practical.** Someone puts a spare seal in his pocket. Nobody explains a feeling, names a lesson or says anything about people in general.
5. **Trust changes what they risk.** Cold: brisk, still a person. Neutral: they remember him. Warm: they worry and bend a rule. Confidant: they say the thing they have been avoiding.
6. **K-04 stays short.** His answers sound like something he would say. Labels that open a service stay plain.
7. **Leave out** puns, quips, pet names, cheer with exclamation marks and therapy talk. If a line is pleased with itself, cut it.
8. **Same length.** Keep a rewrite within about 15 percent. Directions, keys and what a station does stay in.

| Speaker | How they talk |
|---|---|
| Pell | Talks to fill the quiet, fusses with food and drink, goes short when he is frightened |
| Kroll | Night shift. Few words, dry. Remembers every voice she has had on the line |
| Solis | Exact because she worries. Tells him to hold still, asks where it hurts |
| Marguerite | Blunt and physical. Gives orders, then something useful |
| Philippa | Formal and careful. Stops one sentence early |
| Odalys | Counts. Talks about objects through the people who wore them |
| Teddy | Listens more than he talks and breaks off to hear something |
| Sunil | Chatty through a slot, glad of company, tries not to show it |
| Ludo | Tired feet, end of the day, never in a hurry |

| Before | After |
|---|---|
| Rough extraction from the lower deck, K-04. Medical logged a full chassis reset before your pulse stabilized. | Rough extraction from the lower deck, K-04. They had you on the table a good while before your pulse came back. |
| Telemetry bus is live. Verify your transponder ping before stepping onto the grate. | Say something, so I know your radio works. Then you can step on the grate. |
| Good posture on the bench. Hold still while I check your visor rangefinder. | You're favouring that shoulder. Hold still, I'll do the visor first. |
| Drop the damaged hardware on the anvil. We will hammer it straight. | Put it on the anvil, whatever state it's in. I've straightened worse. |
| Verify the collar and pauldron seals before I deploy. | Check the collar for me. It pinches. |
| Bulkhead locked. Which sector coordinates are we routing to? | It's locked till you tell me where. Take your time, I'm sitting down. |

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
