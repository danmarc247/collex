# Tasks: Narrative Acts II to V Ink Branches

## 1. Text

- [x] 1.1 Outpost II scenes, greetings and Sector II intercoms (`story/act2.ink`, `story/telescreens.ink`)
- [x] 1.2 Outpost III scenes (`story/act3.ink`), greetings and Sector III intercoms (`story/outpost3.ink`)
- [x] 1.3 Outpost IV scenes, greetings and Sector IV intercoms (`story/outpost4.ink`)
- [x] 1.4 Outpost V scenes, greetings, Sector V and last-map intercoms (`story/outpost5.ink`)
- [x] 1.5 Post-story scenes for all operators of all outposts (`story/post_story.ink`)

## 2. Story director

- [x] 2.1 Greetings by hub depth and intercoms by zone or capstone id (`src/game/story/table.ts`, `narrator.ts`), tested in `deepSectorNarrative.test.ts`
- [x] 2.2 Chapter 16 due in `wet_room_finale`; chapters 5, 8, 9 and 13 also due in the zones of Sectors III to V
- [x] 2.3 Talk chapters start from the station panel, only where their character works
- [x] 2.4 Unit tests: Compliance and Friction answers, intercom triggers and the three refusal endings

## 3. Wiring outside the story

- [x] 3.1 Scene tables for hub depths 2 to 4 (`src/sim/npc/outpostTalks.ts`; the gate in `outpostGateBeats.ts`)
- [x] 3.3 Closing scenes for all stations of all outposts, opened by the reached ending (`src/sim/npc/postStoryCast.ts`)
- [x] 3.2 Operator names and transmission labels for Outposts III to V in `src/game/hud/conversation.ts`

## 4. Close

- [x] 4.1 Owner approved the existing dialogue in Outposts III to V on 22 December 2026.
- [x] 4.2 Run `npm run verify`, attach the evidence, archive the change
