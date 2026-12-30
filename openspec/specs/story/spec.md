# story Specification

## Purpose

The story of the game: how it is written in ink and built, how its tags drive telescreens, vendors and takes, how the four story phases unlock with progress, and what the game saves of it. This spec is the current truth for story behaviour; it was first written by change `story-four-acts`.

## Requirements

### Requirement: Story sources and build
The story SHALL be written in ink under `story/`, with `story/collex.ink` as a root that only INCLUDEs one file per concern (globals, telescreens, vendors, takes, act1 to act4). `npm run story:build` SHALL lint and compile it with inkjs and write `public/story/collex.json` without errors or warnings. Every content line and choice SHALL carry exactly one unique `#line:<id>` tag, and a `//` inside a line SHALL be escaped.

#### Scenario: Tag vocabulary
- **WHEN** a line is read
- **THEN** its tags are drawn from `#line:<id>` (stable id `<knot>_<nnn>`), `#speaker:<id>`, `#card:<text>` (title card), `#sfx:<name>` and `#mood:<hush|hold|void>`, and for a choice the `#line` tag sits inside the brackets, as in `* [Raise the halberd. #line:chapter_16_112]`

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
The story SHALL consist of 17 chapters numbered in told order, each starting with a title card line (`#card:CHAPTER <NUMBER WORD>: <TITLE>`). The ink function `story_index(n)` SHALL return each chapter's true-chronology index, a permutation of 1 to 17 that differs from the told order. Chapters 1 to 4 SHALL belong to Story phase I, 5 to 8 to Story phase II, 9 to 14 to Story phase III and 15 to 17 to Story phase IV.

#### Scenario: Chapter table
- **WHEN** the chapters are listed in told order
- **THEN** they read as this table (told, story index, title):

| Told | Story | Title |
|---|---|---|
| 1 | 5 | Cycle Forty-One |
| 2 | 7 | The Fourth Coffee |
| 3 | 8 | Approved Uprising |
| 4 | 3 | Residential Unit 4-K |
| 5 | 1 | Umbrella Margins |
| 6 | 2 | Candidate Screening |
| 7 | 9 | The Correct Way to Fall Down |
| 8 | 10 | Blueprints of a Bedroom |
| 9 | 4 | Four Oh Four |
| 10 | 12 | Inside the Line |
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

### Requirement: Delivery kinds
Each chapter SHALL have one kind in `src/game/story/table.ts`. A take SHALL deliver its card and first line at once and drain the rest one per bark window inside a sector, at priority 55. Broadcasts and scenes SHALL deliver every line at once. A talk SHALL be a conversation held at its station; the finale SHALL be a conversation opened by `due`.

#### Scenario: Kinds by chapter
- **WHEN** the table of kinds is read
- **THEN** take is chapters 1, 4 and 9; broadcast 3 and 5; scene 8, 10 and 13; talk 2, 6, 7, 11, 12, 14 and 15; finale 16; epilogue 17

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
`conversation()` SHALL return the lines printed since the last choice and the open choices (`{index, text, id}`), or null. `choose(index)` SHALL advance the story and replace lines and choices, ignoring an index that is not offered. A finished conversation SHALL stay readable with empty choices until one more `choose` closes it or 1,800 steps pass. While one exists, `onEvents` SHALL return no lines but still update trade counters and activity.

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
Ink SHALL hold earned `knowledge` (0 to 100) and five trust values (0 to 10; merchant starts at 3, the others at 2), with `know() = min(100, knowledge + passive())` and `passive() = min(25, deaths * 2 + friction / 4)` in integer division. Commerce SHALL raise a vendor's trust by 1 on every fourth trade while it is below 6. `band(t)` SHALL be 0 for trust 0 to 2, 1 for 3 to 5, 2 for 6 to 8, 3 for 9 and 10; `kband()` SHALL be 0 below know() 25, 1 for 25 to 54, 2 from 55.

#### Scenario: What counts as a trade
- **WHEN** a vendor event arrives
- **THEN** merchant, gaffer and supervisor count buy or sell, proptable counts scrap, calibrate or socket, dubbing counts reroll, and the vending machine only counts pulls

#### Scenario: Mirrors follow the context
- **WHEN** `onEvents` is called with deaths 5, friction 40, sectors cleared 2
- **THEN** the ink variables `deaths`, `friction` and `sectors` read 5, 40 and 2

#### Scenario: Passive knowledge is capped
- **WHEN** deaths 20 and friction 100 are set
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
When a station panel opens and no chapter is ready there, `greet` SHALL visit `greet_<station>` for merchant, gaffer, supervisor, vending, proptable, dubbing and gate, and return no lines for the exit.

#### Scenario: Conditional remarks
- **WHEN** greetings are drawn with the seeded pick (0 to 99)
- **THEN** the merchant slips with "Resetting your cooldowns... sorry, restocking." after reaching Outpost III and outside the early wards when pick < 35 and know() >= 25, and with three or more deaths comments on restocking when 35 <= pick < 60; the supervisor comments on friction when friction >= 50 and pick < 40; the vending machine comments on bricks (two or more) and on deaths (four or more)

#### Scenario: The merchant slips from Story phase II knowledge
- **WHEN** 60 greetings at know() < 25 are compared with 60 greetings at Outpost III after chapter 2 with deaths 12 and friction 20 (know() >= 25)
- **THEN** the slip line appears only in the second set

#### Scenario: Deaths change the merchant
- **WHEN** the merchant is greeted 60 times with 3 deaths after chapter 2 is told
- **THEN** at least one greeting says how many times K-04 died ("You died 3 times. I have 3 new items.")

#### Scenario: Vendors without a greeting
- **WHEN** the exit station opens
- **THEN** no lines are returned; the vending machine still returns a greeting

### Requirement: Outpost I operators answer every visit
In Outpost I Dr. Maren Solis (`greet_solis`) and Vesper Kroll (`greet_kroll`) SHALL answer for gaffer and supervisor on every visit, because they work there.

#### Scenario: The same person on every visit
- **WHEN** the optics bench or the archive console of Outpost I is used several times
- **THEN** Solis or Kroll answers each time, never the holder of that job in another outpost

### Requirement: The panel repeats its operator's last line
The panel SHALL show the last line its operator said, whether the story tags it with the job or with the name.

#### Scenario: The panel repeats the operator
- **WHEN** an operator of any outpost has said a greeting
- **THEN** the panel of that station shows this line instead of its stock text

### Requirement: Greeting line rows follow trust
For vendors with trust the line row SHALL be `g = band(trust) * 3 + ambient_band()` (12 rows).

#### Scenario: Greetings change with trust
- **WHEN** the merchant is greeted 40 times at trust 3 and again 40 times after 12 purchases (trust 6)
- **THEN** the two sets of lines (each with at least 3 distinct lines) have no line in common

### Requirement: Reactive barks and rate limits
`onEvents(events, ctx)` SHALL turn simulation events into at most one bark per call, chosen by priority, with ties broken by the seeded Rng. A bark SHALL be rate-limited to one per 360 steps, except candidates of priority 90 or more. The line variants of every bark SHALL depend on the act (`act()` 1 to 4).

#### Scenario: Priorities
- **WHEN** several candidates compete
- **THEN** the order is K-04's own thought 95, player death 90, prop-brick vending result 85, exit opening 80, first pickup of a tier 75, camera post destroyed 70, kill streak 60, queued take line 55, scene entry 50, standing still 50, other vending results 45, pack wake 40

#### Scenario: Triggers
- **WHEN** events arrive
- **THEN** a kill streak is 5 kills inside 180 steps with a 600-step cooldown; standing still is 600 steps without step, swing, shot, dodge, hit, pickup, equip or stim inside a sector, once per idle spell; each tier 1 to 6 has a first-pickup bark; a brick pull plays the brick bark and a denied pull the denied bark; entering a scene plays its scene bark, and in a sector 20 percent of the time K-03's ambient scrap plays instead; K-04's own one-liner is eligible after a level, wake or exit event with chance 0.08 and never twice within 3,600 steps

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
- **WHEN** a `level` event arrives for hub, tenement and foundry (each with a fresh director)
- **THEN** each returns a line from its scene knot (or K-03's scrap or K-04's thought), and an `exitOpen` event returns a `bark_exit_` line

#### Scenario: K-04's own lines are rare
- **WHEN** 100 `level` events arrive 400 steps apart
- **THEN** every `bark_k04` line is at least 3,600 steps after the previous one, and at least one plays

### Requirement: Determinism
The director SHALL be deterministic for a seed: the same seed and the same calls SHALL give the same lines. All random choices SHALL go through the seeded `Rng` of `src/sim/core/rng.ts`, and the ink story's random seed SHALL be set from the seed.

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

#### Scenario: Trade without a remark
- **WHEN** the merchant is traded with four times and no line is said
- **THEN** the narrator has a new state to save, and it holds the raised trust

#### Scenario: Answer that lowers a meter
- **WHEN** an answer lowers compliance or friction in ink
- **THEN** the simulation receives the loss, like it receives a gain

### Requirement: Endings
The finale (chapter 16) SHALL branch on friction. With friction below 15 the only choice SHALL be to raise the halberd, leading to ending `renewal` (chapter 17). With friction 15 or more the choices SHALL be raise the halberd (`renewal`) or do not swing, which leads to a final choice of last words. All three refusals SHALL converge on the Collapse; `renewal` SHALL end in chapter 17 with no Collapse.

#### Scenario: Last words
- **WHEN** the player does not swing
- **THEN** "Say: it is only a roof." (ending `quiet`) is always offered, "Say: thank you, all of you." (ending `courtesy`) when the total of the five trust values is at least 14, and "Open the book. Count them." (ending `audit`) when the pen from chapter 14 was taken

#### Scenario: Last lines vary
- **WHEN** a refusal ending plays
- **THEN** all three end on a single `>` cursor, quiet colours its lines by total trust (18 or more tender, 9 or more hesitant, otherwise alone), courtesy gives each vendor with trust 6 or more a beat, audit opens the umbrella to show the rain rig if K-04 has it, and know() 95 or more adds a line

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

### Requirement: Content rules
The story text SHALL be science fiction only, English, deadpan, and SHALL contain no music (no songs, melodies, instruments played as music), no URLs, and no references to or quotations of existing works. Speaker ids SHALL be lowercase ids documented in `docs/story/characters.md`.

#### Scenario: No music and no URLs
- **WHEN** the ink sources are scanned for the words music, song, melody and the string http
- **THEN** none appear

### Requirement: No film wording for the player
Interface texts, names and story lines SHALL NOT use film-set or production words. The few prescribed exceptions, such as the button "[START NEW TAKE]" and the cards of chapters 13 and 17, SHALL be listed in `tests/unit/story/playerWording.test.ts`. Item texts follow the stricter list of `item-flavor`.

#### Scenario: Texts are scanned
- **WHEN** all texts the player can read are scanned for film words
- **THEN** only the listed exceptions are found

### Requirement: Campaign reveal
The game SHALL keep the first two sectors grounded regardless of knowledge and reserve staging clues for Sector III onward.

#### Scenario: Experienced early player
- **WHEN** a player returns to the Foundry with high knowledge before reaching the Gallery
- **THEN** ambient lines remain grounded and later revelations wait

### Requirement: Dialogue room
REVIEW SHALL offer all story NPCs in one safe Corroded Noir room with selectable sector and story state.

#### Scenario: Rehearse dialogue
- **WHEN** the reviewer approaches a speaker and selects a conversation
- **THEN** Ink presents the lines and available choices without changing campaign saves

### Requirement: The renewal is settled only after the Pale Sovereign
Raising the weapon in chapter 16 SHALL end that chapter with the twelve armed and no ending set. The fall of the twelve and the entrance of the Pale Sovereign SHALL be told by the knot `chapter_16_sovereign_rises`, which the game visits when the twelfth operative is down, never before the fight. The knot `chapter_16_sovereign_down` SHALL set the ending `renewal` and lead to chapter 17. The game SHALL visit it once the boss is down in the story finale, and never in free roam.

#### Scenario: Weapon raised
- **WHEN** the player raises the weapon in chapter 16
- **THEN** nobody has fallen, the Pale Sovereign has not been mentioned and the ending is still empty

#### Scenario: Sovereign down
- **WHEN** `chapter_16_sovereign_down` is visited
- **THEN** the ending is `renewal` and chapter 17 is told

### Requirement: The Pale Sovereign talks
The Pale Sovereign SHALL speak under the speaker tag `sovereign` as a polite host with a slightly technical voice, and without technical words once its core opens. Its lines SHALL NOT replace or cover the plain refusal notice.

#### Scenario: Lines may repeat
- **WHEN** the player dies in the fight, stands still or fights it again in free roam
- **THEN** the `bark_sovereign_*` lines can play in every attempt, and the phase lines play once

#### Scenario: Long scenes are heard in full
- **WHEN** the entrance or the defeat of the Pale Sovereign is told
- **THEN** all of its lines stand in one talk, in order, and stay until the player closes it or dies

#### Scenario: Nothing is lost
- **WHEN** the defeat or the last words begin while lines of the open core are still waiting
- **THEN** the talk first tells the line that could not be read yet and the waiting lines, in order, and none of them comes back after it

#### Scenario: Reading is not standing still
- **WHEN** a talk was open for longer than the time after which standing still is remarked on
- **THEN** no such remark follows its end; the time counts from there

#### Scenario: Silence during the fight
- **WHEN** Silence starts while the Pale Sovereign stands
- **THEN** `chapter_16_sovereign_silence` plays, it sits down, and the same last words are offered as at the pivot

### Requirement: Chapter unlock conditions
A chapter SHALL be due when the ink function `chapter_ready(n)` returns true and the chapter has not been told. `due(ctx)` SHALL start the first ready chapter of kind take, broadcast, scene or finale in told order, at most one per call and not within 1,200 steps of the previous chapter (the finale is exempt). `greet(station, ctx)` SHALL start the first ready talk chapter held at that station. A told chapter SHALL never be shown again.

#### Scenario: Unlock table
- **WHEN** `chapter_ready(n)` is evaluated (know() is knowledge earned plus passive knowledge)
- **THEN** it follows this table:

| Chapter | Rule |
|---|---|
| 1 | in a sector: the scene is tenement, foundry or stacks, or the zone belongs to Sector III, IV or V |
| 2 | station merchant, and sectors cleared >= 1 or deaths >= 1 |
| 3 | scene foundry, or in a sector with kills >= 40 |
| 4 | in a sector, sectors cleared >= 2, chapter 1 told |
| 5 | a zone of Sector III, IV or V; know() >= 20 |
| 6 | station supervisor, and (supervisor trust >= 4 or know() >= 25) |
| 7 | station gaffer, and (deaths >= 2 or friction >= 20) |
| 8 | scene foundry, or a zone of Sector III, IV or V; sectors cleared >= 3, know() >= 30 |
| 9 | a zone of Sector IV or V; know() >= 35 |
| 10 | in a sector, compliance >= 55, kills >= 150 |
| 11 | station proptable, know() >= 40 |
| 12 | station dubbing, and (know() >= 45 or dubbing trust >= 5) |
| 13 | a zone of Sector V; know() >= 55 |
| 14 | station supervisor of Outpost IV or V, chapter 6 told, know() >= 65 |
| 15 | station gate of Outpost V after `hub5_ludo_all_zones_clear`, chapter 14 told, know() >= 80 |
| 16 | zone `wet_room_finale` (the final map after Sector 5), chapter 15 told; knowledge 90 is asked for once, at the gate |
| 17 | never due alone; reached from `chapter_16_sovereign_down` |

#### Scenario: Sector entry unlocks chapter 1
- **WHEN** `due` is called on a fresh director with the scene `tenement` at tick 600
- **THEN** the first line carries the card `CHAPTER ONE: CYCLE FORTY-ONE`

#### Scenario: Chapter 2 needs a cleared sector or a death
- **WHEN** the merchant station opens at the hub with 0 sectors cleared and 0 deaths
- **THEN** a plain greeting is returned; with 1 sector cleared (or 1 death) the first line carries the card `CHAPTER TWO: THE FOURTH COFFEE` and a conversation with 3 choices is open

#### Scenario: Chapter 3 follows the Foundry or forty kills
- **WHEN** `due` is called on a fresh director in the Foundry
- **THEN** chapter 1 comes first (it is earlier in told order); and in the Tenement with 39 kills a later call returns nothing, while with 40 kills it returns `CHAPTER THREE: APPROVED UPRISING`

#### Scenario: Chapter 5 needs Sector III and knowledge twenty
- **WHEN** the zone is `bloom_gallery`, with deaths 2 and friction 20 (passive knowledge 4 + 5 = 9, so know() = 9)
- **THEN** chapter 5 is not due; with deaths 6 and friction 40 (passive 12 + 10 = 22) it is due and `CHAPTER FIVE: UMBRELLA MARGINS` is returned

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
- **WHEN** a scripted run raises sectors cleared, deaths, friction, compliance and kills step by step, visiting each station in turn
- **THEN** the cards shown are exactly those of chapters 1 to 16 in told order, `seenChapters()` lists 1 to 16, and the finale conversation is open

#### Scenario: Finale needs chapter 15 and knowledge ninety
- **WHEN** a fresh director is given a context with zone `wet_room_finale`, 100 deaths and friction 100
- **THEN** the card `CHAPTER SIXTEEN: TURN OFF THE RAIN` is not returned (chapter 15 is untold)

#### Scenario: The finale is told whatever happened on the way in
- **WHEN** chapter 15 is told and know() falls below 90 after the player has passed the gate into `wet_room_finale`
- **THEN** chapter 16 is still due there

#### Scenario: Nothing else is told in the final map
- **WHEN** chapters 10 and 13 are untold, their conditions hold and the zone is `wet_room_finale`
- **THEN** neither of them is due there

#### Scenario: No finale outside the final map
- **WHEN** chapter 15 is told, know() is 90 and `due` is called in the scene `stacks` without the final map
- **THEN** chapter 16 is not returned; in the zone `wet_room_finale` it is

#### Scenario: The campaign tells every chapter
- **WHEN** a run goes through the zones of Sectors I to V in order and visits each station in turn
- **THEN** chapters 1 to 16 are shown in told order and chapter 16 is shown in `wet_room_finale`

#### Scenario: The station panel starts a talk chapter
- **WHEN** a station panel in an outpost asks for that station's plain greeting while a talk chapter held there is ready and the character who holds it works in that outpost
- **THEN** the chapter starts instead of the greeting; where another character works the station, the plain greeting plays

### Requirement: Story line audio cues and ambience moods
When a spoken story line carries an `#sfx:<name>` tag, the game SHALL play the corresponding synthesized diegetic sound cue once when that line is presented. When a spoken line carries `#mood:<hush|hold|void>`, the audio engine SHALL duck ambience (`hush` gentler, `hold` lower, `void` silent with fixture hums muted) while that mood is active and restore normal ambience when the conversation closes or the bark expires.

#### Scenario: Story sfx tag resolves and plays
- **WHEN** a story line carries `#sfx:stamp` or any `#sfx:` tag authored in `story/*.ink`
- **THEN** the tag maps to a valid synthesized sound definition in `SOUNDS` and plays when presented

#### Scenario: Story mood ducks ambience
- **WHEN** `AudioMix.storyMood` is `'hush'`, `'hold'`, or `'void'`
- **THEN** ambient layer gains are strictly ordered `normal > hush > hold > void === 0`
