## ADDED Requirements

### Requirement: Story sources and build
The story SHALL be written in ink under `story/`, with `story/collex.ink` as the root that only INCLUDEs one file per concern: globals, telescreens (barks), vendors, takes, and one file per act (act1 to act4). `npm run story:build` SHALL lint and compile it with the inkjs compiler and write `public/story/collex.json`. The compile SHALL produce no errors and no warnings. Every content line and every choice SHALL carry exactly one `#line:<id>` tag, ids SHALL be unique, and a `//` inside a line SHALL be escaped. The story SHALL hold at least 2,500 lines of ink.

Tag vocabulary: `#line:<id>` (stable id, `<knot>_<nnn>`), `#speaker:<id>`, `#card:<text>` (title card), `#sfx:<name>`, `#mood:<hush|hold|void>`. For a choice the id is inside the brackets: `* [Ask about the umbrellas. #line:chapter_02_020]`.

#### Scenario: Compile is clean
- **WHEN** all files under `story/` are compiled through `inkjs/full` with an in-memory file handler for the INCLUDEs
- **THEN** the compiler reports zero errors and zero warnings, and the JSON is produced

#### Scenario: Every line and choice is tagged
- **WHEN** the sources are linted
- **THEN** no content line or choice lacks a `#line:` tag, no id repeats across files, and no line contains an unescaped `//`

#### Scenario: Volume and file split
- **WHEN** the non-empty lines of all ink files are counted
- **THEN** there are at least 2,500, and the files collex, globals, vendors, telescreens, takes, act1, act2, act3 and act4 all exist

#### Scenario: Compiled file is current
- **WHEN** `public/story/collex.json` is compared with a fresh compile of the sources
- **THEN** they are equal

### Requirement: Seventeen chapters told out of order
The story SHALL consist of 17 chapters, numbered in told order (1 to 17), each starting with a title card line (`#card:CHAPTER <NUMBER WORD>: <TITLE>`). Each chapter SHALL have a story-order index returned by the ink function `story_index(n)`; the 17 indices SHALL be a permutation of 1 to 17, so the true chronology can be reconstructed. The told order SHALL differ from the true order. Chapters 1 to 4 belong to Act I (The Authorized Hunt), 5 to 8 to Act II (The Mirroring), 9 to 14 to Act III (The Ensemble), 15 to 17 to Act IV (The Fourth Wall Collapse).

| Told | Story | Title |
|---|---|---|
| 1 | 5 | Take Forty-One |
| 2 | 7 | The Fourth Coffee |
| 3 | 8 | Approved Uprising |
| 4 | 3 | Residential Unit 4-K |
| 5 | 1 | Umbrella Margins |
| 6 | 2 | Casting Call |
| 7 | 9 | The Correct Way to Fall Down |
| 8 | 10 | Blueprints of a Bedroom |
| 9 | 4 | Four Oh Four |
| 10 | 12 | Good Take |
| 11 | 6 | Returned to Inventory |
| 12 | 11 | Retention |
| 13 | 13 | Stage Marks |
| 14 | 14 | The Pages Rewrite Themselves |
| 15 | 15 | Twelve Clipboards |
| 16 | 16 | Turn Off the Rain |
| 17 | 17 | Renewed for Another Season |

#### Scenario: Story order is a permutation
- **WHEN** `story_index(n)` is evaluated for n = 1 to 17
- **THEN** the results sorted are 1 to 17, and they equal the `storyIndex` column of `src/game/story/table.ts`

#### Scenario: Chapters are told out of order
- **WHEN** the story indices are read in told order
- **THEN** the sequence is not ascending; chapter 5 (story 1) is told fifth, chapter 1 (story 5) is told first, and chapters 16 and 17 close both orders

#### Scenario: Every chapter path ends
- **WHEN** every choice path through each chapter knot is walked depth first (bounded by 60,000 steps and depth 80) under three variable settings (a fresh game, a game of high trust and knowledge, a game of high friction)
- **THEN** each path ends in a state with no choices and no content line lacks a `#line:` tag

### Requirement: Chapter unlock rules
A chapter SHALL be due when the ink function `chapter_ready(n)` returns true and the chapter has not been told. `know()` below means knowledge earned plus passive knowledge (see "Knowledge and trust"). The rules are:

| Chapter | Rule |
|---|---|
| 1 | the scene is a sector (tenement, foundry or stacks) |
| 2 | station merchant, and sectors cleared >= 1 or deaths >= 1 |
| 3 | scene foundry, or in a sector with kills >= 40 |
| 4 | in a sector, sectors cleared >= 2, chapter 1 told |
| 5 | scene stacks, best depth >= 2, know() >= 20 |
| 6 | station supervisor, and (supervisor trust >= 4 or know() >= 25) |
| 7 | station gaffer, and (deaths >= 2 or friction >= 20) |
| 8 | scene foundry or stacks, sectors cleared >= 3, know() >= 30 |
| 9 | scene stacks, best depth >= 5, know() >= 35 |
| 10 | in a sector, compliance >= 55, kills >= 150 |
| 11 | station proptable, know() >= 40 |
| 12 | station dubbing, and (know() >= 45 or dubbing trust >= 5) |
| 13 | scene stacks, best depth >= 7, know() >= 55 |
| 14 | station supervisor, chapter 6 told, know() >= 65 |
| 15 | station gate, chapter 14 told, know() >= 80 |
| 16 | scene stacks, best depth >= 10, chapter 15 told, know() >= 90 |
| 17 | never due alone; reached from the end of chapter 16 |

`due(ctx)` SHALL examine chapters of kind take, broadcast, scene and finale in told order and start the first that is ready. It SHALL show at most one such chapter per call, and not within 1,200 steps of the previous chapter (the finale is exempt). `greet(station, ctx)` SHALL start the first ready talk chapter held at that station. A told chapter SHALL never be shown again.

#### Scenario: Sector entry unlocks chapter 1
- **WHEN** `due` is called on a fresh director with the scene `tenement` at tick 600
- **THEN** the first line carries the card `CHAPTER ONE: TAKE FORTY-ONE`

#### Scenario: Chapter 2 needs a cleared sector or a death
- **WHEN** the merchant station opens at the hub with 0 sectors cleared and 0 deaths
- **THEN** a plain greeting is returned; with 1 sector cleared (or 1 death) the first line carries the card `CHAPTER TWO: THE FOURTH COFFEE` and a conversation with 3 choices is open

#### Scenario: Chapter 3 follows the Foundry or forty kills
- **WHEN** `due` is called on a fresh director in the Foundry
- **THEN** chapter 1 comes first (it is earlier in told order); and in the Tenement with 39 kills a later call returns nothing, while with 40 kills it returns `CHAPTER THREE: APPROVED UPRISING`

#### Scenario: Chapter 5 needs depth two and knowledge twenty
- **WHEN** the scene is the Stacks with best depth 2, deaths 2 and friction 20 (passive knowledge 4 + 5 + 2 = 11, so know() = 11)
- **THEN** chapter 5 is not due; with best depth 4, deaths 6 and friction 40 (passive 12 + 10 + 4 = 26, capped at 25) it is due and `CHAPTER FIVE: UMBRELLA MARGINS` is returned

#### Scenario: Chapter 7 needs deaths or friction at the Gaffer
- **WHEN** the Gaffer's station opens with deaths 1 and friction 19
- **THEN** a plain greeting is returned; with deaths 2 (or friction 20) the card `CHAPTER SEVEN: THE CORRECT WAY TO FALL DOWN` is returned

#### Scenario: Chapter 10 needs compliance 55 and 150 kills
- **WHEN** chapters 1 and 3 are already told and, in a sector, `due` is called with compliance 54 and kills 150, then with compliance 55 and kills 149, then with compliance 55 and kills 150
- **THEN** chapter 10 is returned only on the third call

#### Scenario: Talk chapters wait for their station
- **WHEN** `due` is called at the hub with 5 sectors cleared, 5 deaths and friction 50
- **THEN** nothing is returned, because chapters 2, 6, 7, 11, 12, 14 and 15 are conversations that only `greet` can start

#### Scenario: Chapter gap and once only
- **WHEN** chapter 1 is shown at tick 1000 and `due` is called again at tick 1100 in a context where chapter 3 is ready
- **THEN** nothing is returned; at tick 2200 chapter 3 is returned; and a chapter already told is never returned again

#### Scenario: A full run unlocks every chapter once
- **WHEN** a scripted run raises sectors cleared, deaths, friction, compliance, kills and best depth step by step, visiting each station in turn
- **THEN** the cards shown are exactly those of chapters 1 to 16 in told order, `seenChapters()` lists 1 to 16, and the finale conversation is open

#### Scenario: Finale needs chapter 15 and knowledge ninety
- **WHEN** a fresh director is given a context with best depth 12, scene stacks, 100 deaths and friction 100
- **THEN** the card `CHAPTER SIXTEEN: TURN OFF THE RAIN` is not returned (chapter 15 is untold)

### Requirement: Delivery kinds
Each chapter SHALL have one kind, defined in `src/game/story/table.ts`: `take` (found takes: chapters 1, 4, 9), `broadcast` (3, 5), `scene` (8, 10, 13), `talk` (2, 6, 7, 11, 12, 14, 15), `finale` (16), `epilogue` (17). A take SHALL be delivered as its first two lines (card, then one line) at once, and the remaining lines SHALL drain one per bark window while the player is inside a sector, with priority 55. Broadcasts and scenes SHALL deliver every line at once. A talk SHALL be a conversation held at its station. The finale SHALL be a conversation opened by `due`.

#### Scenario: Takes arrive card first and drain as barks
- **WHEN** chapter 1 is returned by `due` at tick 600 in the Tenement
- **THEN** exactly two lines are returned; `onEvents` at tick 700 returns the third line (speaker `stage`); at tick 800 nothing (window of 360 steps); at tick 1100 the fourth line

#### Scenario: Broadcasts and scenes arrive at once
- **WHEN** chapter 3 (broadcast) or chapter 8 (scene) is returned
- **THEN** more than ten lines arrive in one call, the first with a `card`, and none are queued

#### Scenario: Talks open at their station
- **WHEN** the merchant panel opens and chapter 2 is ready
- **THEN** `conversation()` returns the lines so far and 3 choices, each choice with an id starting `chapter_02_`

### Requirement: Conversations
`conversation()` SHALL return the lines printed since the last choice and the open choices (`{index, text, id}`), or null when none is open. `choose(index)` SHALL advance the story with that choice index and replace the lines and choices; an index that is not offered SHALL be ignored. When no choices remain the conversation SHALL stay readable (empty `choices`) until `choose` is called once more, which closes it, or until 1,800 steps have passed since it ended. While a conversation exists, `onEvents` SHALL return no lines (but still update trade counters and activity).

#### Scenario: Choices advance the conversation
- **WHEN** chapter 2 is open and `choose(0)` is called, then `choose(99)`
- **THEN** the first call replaces the lines (K-04 answers "Three.") and offers new choices; the second call changes nothing

#### Scenario: A finished conversation waits to be closed
- **WHEN** the last choice of chapter 2 has been taken
- **THEN** `conversation()` still returns the closing lines with `choices` empty, and a further `choose(0)` makes it null

#### Scenario: Barks are suppressed while a conversation is open
- **WHEN** a conversation is open and a `wake` event arrives
- **THEN** `onEvents` returns an empty array; after the conversation is closed, the next `wake` bark plays

#### Scenario: A stale closed conversation expires
- **WHEN** the last choice was taken at tick T and `onEvents` is called at tick T + 1799 and then at T + 1800
- **THEN** the first call returns nothing and the conversation is still readable; at T + 1800 it is gone

### Requirement: Knowledge and trust
Ink SHALL hold `knowledge` (0 to 100, earned), five trust values (merchant start 3, gaffer 2, supervisor 2, dubbing 2, proptable 2; each 0 to 10) and the function `know() = min(100, knowledge + passive())` with `passive() = min(25, deaths * 2 + friction / 4 + best_depth)` using integer division. `learn(n)` SHALL clamp knowledge to 0..100; `bump(v, n)` SHALL clamp a trust value to 0..10. Commerce SHALL raise trust by 1 on every fourth trade with a vendor while its trust is below 6 (merchant and gaffer: buy or sell; supervisor: buy or sell; proptable: scrap, calibrate or socket; dubbing: reroll; the vending machine counts pulls only). The `band(t)` of a trust value SHALL be 0 for 0..2, 1 for 3..5, 2 for 6..8, 3 for 9..10; `kband()` SHALL be 0 below know() 25, 1 for 25..54, 2 from 55.

#### Scenario: Mirrors follow the context
- **WHEN** `onEvents` is called with deaths 5, friction 40, sectors cleared 2, best depth 3
- **THEN** the ink variables `deaths`, `friction`, `sectors` and `best_depth` read 5, 40, 2 and 3

#### Scenario: Passive knowledge is capped
- **WHEN** deaths 20, friction 100 and best depth 30 are set
- **THEN** `passive()` is 25 and, with knowledge 90, `know()` is 100

#### Scenario: Knowledge is clamped
- **WHEN** knowledge is 95 and `learn(10)` is evaluated
- **THEN** knowledge becomes 100

#### Scenario: Commerce raises trust slowly
- **WHEN** the merchant is traded with 3, 4, 8, 12 and 16 times (buy events)
- **THEN** merchant trust reads 3, 4, 5, 6 and 6: +1 on each fourth trade, never above 6 by commerce

#### Scenario: Trust stays inside 0 to 10
- **WHEN** gaffer trust is 10 and the player refuses to fall in chapter 7 (a +2 choice), and `clamp(-3, 0, 10)` and `clamp(12, 0, 10)` are evaluated
- **THEN** gaffer trust is still 10, and the clamps return 0 and 10

### Requirement: Vendor greetings
When a station panel opens and no chapter is ready there, `greet` SHALL visit `greet_<station>` for merchant, gaffer, supervisor, vending, proptable, dubbing and gate, and return an empty list for the exit. For the vendors with trust the line row SHALL be chosen by `g = band(trust) * 3 + kband()` (12 rows, cold to confidant, unaware to certain). The merchant SHALL slip with "Resetting your cooldowns... sorry, restocking." in 35 percent of greetings (pick < 35) once know() >= 25, and with three or more deaths SHALL comment on restocking in a further 25 percent (35 <= pick < 60). The supervisor SHALL comment on friction when friction >= 50 (pick < 40). The vending machine SHALL comment on bricks (two or more) and on deaths (four or more).

#### Scenario: Greetings change with trust
- **WHEN** the merchant is greeted 40 times at trust 3 and again 40 times after 12 purchases (trust 6)
- **THEN** the two sets of lines (each with at least 3 distinct lines) have no line in common

#### Scenario: The merchant slips from Act II knowledge
- **WHEN** 60 greetings at know() < 25 are compared with 60 greetings after chapter 2 with deaths 12 and friction 20 (know() >= 25)
- **THEN** the slip line appears only in the second set

#### Scenario: Deaths change the merchant
- **WHEN** the merchant is greeted 60 times with 3 deaths after chapter 2 is told
- **THEN** at least one greeting says how many times K-04 died ("You died 3 times. I have 3 new items.")

#### Scenario: Vendors without a greeting
- **WHEN** the exit station opens
- **THEN** no lines are returned; the vending machine still returns a greeting

### Requirement: Reactive barks and rate limits
`onEvents(events, ctx)` SHALL turn simulation events into at most one bark per call, chosen by priority: K-04's own thought 95; player death 90; prop-brick vending result 85; exit opening 80; first pickup of a tier 75; camera post destroyed 70; kill streak 60; queued take line 55; scene entry 50; standing still 50; other vending results 45; pack wake 40. A bark SHALL be rate-limited to one per 360 steps, except candidates with priority 90 or more. Ties SHALL be broken with the seeded Rng. A kill streak is 5 kills inside 180 steps, with a 600-step cooldown; standing still is 600 steps without step, swing, shot, dodge, hit, pickup, equip or stim events inside a sector, once per idle spell. The first pickup of each tier 1 to 6 SHALL play once; a vending gamble yielding the prop brick SHALL play the brick bark; denied pulls at the machine SHALL play the denied bark. Entering a scene (`level`) SHALL play that scene's bark; in a sector, 20 percent of the time K-03's ambient scrap plays instead. K-04's own one-liner SHALL be eligible after a level, wake or exit event, with chance 0.08, and never twice within 3,600 steps. The line variants of every bark SHALL depend on the act (`act()` 1 to 4).

#### Scenario: Wake gives a telescreen line
- **WHEN** a `wake` event arrives in the Tenement at tick 1000
- **THEN** one line is returned with an id starting `bark_wake_` and a non-empty speaker

#### Scenario: Rate limit and death bypass
- **WHEN** wakes arrive at ticks 1000, 1100, 1359, 1360, 1400 and a player death at 1401
- **THEN** lines are returned at 1000 and 1360 only (360-step window) and at 1401 (priority 90 bypasses)

#### Scenario: Priority picks the rarer line
- **WHEN** one call carries a `wake` and a `propBreak` of kind `camera_post#3`
- **THEN** the returned line id starts `bark_camera_`

#### Scenario: Kill streak
- **WHEN** four deaths at ticks 2000, 2010, 2020, 2030 return nothing and a fifth at 2040 arrives
- **THEN** a `bark_streak_` line is returned, and another death at 2100 returns nothing (cooldown 600)

#### Scenario: Standing still
- **WHEN** the player enters the Foundry at tick 0, then nothing happens until tick 700
- **THEN** a `bark_still_` line is returned at 700 and not again at 1400; after a step event at 1500, a new one is returned at 2200

#### Scenario: First pickup of each tier
- **WHEN** a tier 3 item is picked up, then another tier 3 item, then a tier 4 item (spaced by 360 steps or more)
- **THEN** `bark_tier_3_` plays once, nothing the second time, `bark_tier_4_` the third time

#### Scenario: Vending results
- **WHEN** a gamble yields a prop brick, a tier 5 item, and a denied pull follows
- **THEN** the lines come from `bark_vend_brick`, `bark_vend_win` (grade by tier) and `bark_vend_denied`

#### Scenario: Entering each scene
- **WHEN** a `level` event arrives for hub, tenement, foundry and stacks (each with a fresh director)
- **THEN** each returns a line from its scene knot (or K-03's scrap or K-04's thought), and an `exitOpen` event returns a `bark_exit_` line

#### Scenario: K-04's own lines are rare
- **WHEN** 100 `level` events arrive 400 steps apart
- **THEN** every `bark_k04` line is at least 3,600 steps after the previous one, and at least one plays

### Requirement: Determinism
The director SHALL be deterministic for a seed: the same seed and the same calls SHALL give the same lines. All random choices SHALL go through the seeded `Rng` of `src/sim/rng.ts`, and the ink story's random seed SHALL be set from the seed.

#### Scenario: Same seed same lines
- **WHEN** the same scripted call sequence is run twice with seed 42
- **THEN** the two outputs are equal and contain more than 6 lines

#### Scenario: Different seeds differ
- **WHEN** the sequence is run with seeds 1 to 5
- **THEN** at least two outputs differ

### Requirement: Save and restore
`save()` SHALL return a string holding the ink state, the roll counter, the rate-limit clocks, the tiers heard, the recent kills, the take queue and any open conversation. `load()` SHALL restore all of it so that a restored director continues exactly like the original.

#### Scenario: Save and load round trip
- **WHEN** a director is saved after chapter 1, a wake and a tier 2 pickup, and a second director loads it
- **THEN** `save()` of the copy equals the saved string, and both produce the same lines for the same later calls

#### Scenario: Conversation survives save
- **WHEN** a director with chapter 2 open after one choice is saved and loaded into another
- **THEN** `conversation()` of the copy equals the original, and the same next choice gives the same result and the same `knowledge`

### Requirement: Endings
The finale (chapter 16) SHALL branch on friction. With friction below 15 the Interlocutor SHALL say that he will not offer the quiet thing and the only choice SHALL be to raise the halberd, leading to ending `renewal` (chapter 17). With friction 15 or more the choices SHALL be: raise the halberd (`renewal`) or do not swing. Not swinging SHALL lead to a final choice of last words: "it is only a roof" (ending `quiet`, always offered), "thank you, all of you" (ending `courtesy`, offered when the total of the five trust values is at least 14) and "open the book, count them" (ending `audit`, offered when the pen from chapter 14 was taken). All three refusals SHALL end on the same last line, a single `>` cursor (the Collapse), and each SHALL colour its last lines by trust (quiet: total trust >= 18 tender, >= 9 hesitant, otherwise alone; courtesy: each vendor with trust >= 6 gets their own beat; audit: the umbrella opens and shows the rain rig if K-04 has it) and by knowledge (know() >= 95 adds a line). `renewal` SHALL end in chapter 17 with no Collapse.

#### Scenario: Obedient player is renewed
- **WHEN** the finale is walked with friction 0 (or 14) and compliance 90
- **THEN** every path ends with ending `renewal` and chapter 17 is told

#### Scenario: Refusal endings gate on trust and the pen
- **WHEN** the finale is walked with friction 15 and default trust (total 11), then with merchant trust 6 (total 14), then with the pen
- **THEN** the endings reachable are quiet and renewal; then also courtesy; then also audit (13 total trust does not offer courtesy)

#### Scenario: All refusals converge on the Collapse
- **WHEN** every path to the endings quiet, courtesy and audit is walked
- **THEN** each ends with the line `>` spoken by `telescreen`, and `collapse()` returns echo lines only after an ending is set

#### Scenario: Renewal has no Collapse
- **WHEN** the path to `renewal` is walked
- **THEN** it ends with the chyron `[RENEWED // SEASON TWO // AUDIENCE RETENTION: 99.7%]` and contains no `>` line; `collapse()` returns nothing

### Requirement: Interface decay progress
`progress()` SHALL return `story_progress() / 100` clamped to 0..1, where `story_progress() = chapters_told * 60 / 17 + know() * 40 / 100` with integer division.

#### Scenario: Progress formula
- **WHEN** chapter 1 has just been told (knowledge 2, nothing passive)
- **THEN** `progress()` is 0.03 ((1 * 60 / 17 = 3) + (2 * 40 / 100 = 0)); on a fresh director it is 0

#### Scenario: Progress stays in range
- **WHEN** a full run to the finale is played
- **THEN** progress never decreases and stays between 0 and 1

### Requirement: Title cards and echo lines in the HUD
A line carrying a `card` SHALL be shown as a chapter title card, not as a bark: the chapter label (the text before the first colon), the title and, as a note, the line's own text, over the action for 4.8 seconds, fading in and out. A card SHALL never take input. With reduced motion it SHALL appear and disappear without fading. A chapter told in the conversation panel SHALL also give its card once. During the Collapse the narrator's `echo()` (the director's `collapse()`) SHALL be called once per beat (first at 12 s of Collapse time, then every 6 s, at most six times), and the line SHALL be shown as a quiet subtitle under the cursor while the cursor is up and subtitles are on.

#### Scenario: Title card shows label, title and note
- **WHEN** a card line `CHAPTER NINE: FOUR OH FOUR` with the note `Week Zero.` reaches the HUD store
- **THEN** the card shows `CHAPTER NINE`, `FOUR OH FOUR` and `Week Zero.`, ignores the pointer and hides after 4.8 seconds

#### Scenario: Title card honours reduced motion
- **WHEN** a card is shown with reduced motion on
- **THEN** it has no animation and is fully opaque

#### Scenario: Talk chapters give their card once
- **WHEN** the merchant is greeted with chapter 2 ready, and greeted again
- **THEN** the first call returns the card `CHAPTER TWO: THE FOURTH COFFEE` and the second returns nothing

#### Scenario: Echo lines follow the beats
- **WHEN** the Collapse time is 0, 12, 17.9, 18 and 200 seconds
- **THEN** the beat is -1, 0, 0, 1 and 5

#### Scenario: Echo subtitle during the cursor
- **WHEN** an echo line is in the store while the Collapse shows the cursor, then with subtitles off, then during the black hold
- **THEN** the line is shown, hidden and hidden

#### Scenario: Echo lines follow the ending
- **WHEN** the quiet ending is reached and `echo()` is called twice, and after the renewal ending
- **THEN** the first two lines are the merchant's and the gaffer's, and the renewal gives none

### Requirement: Content rules
The story text SHALL be science fiction only, English, deadpan, and SHALL contain no music (no songs, melodies, instruments played as music), no URLs, and no references to or quotations of existing works. Speaker ids SHALL be lowercase ids documented in `docs/story/characters.md`.

#### Scenario: No music and no URLs
- **WHEN** the ink sources are scanned for the words music, song, melody and the string http
- **THEN** none appear
