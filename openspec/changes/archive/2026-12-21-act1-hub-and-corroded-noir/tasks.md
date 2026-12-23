## 1. Priority 1 — `corroded_noir` Field Encounters (Call-Boxes & Sump Mechanic)
- [x] 1.1 Build pure-sim `src/sim/npc/fieldEncounters.ts` with Yuka facing, Sutra state rules, and Tracery 3-line wall intercom transmissions + sump mechanic patience trade
- [x] 1.2 Add unit tests `tests/unit/sim/fieldEncounters.test.ts` verifying determinism, intercom ringing/answering, sump mechanic 180-step patience & attack reset, and zero banned terms (depends: 1.1)

## 2. Priority 2 — Outpost-04 Hub I Operator Triad in Ink
- [x] 2.1 Add `trust_solis` & `trust_kroll` in `story/globals.ink`, add Vesper Kroll briefing & Dr. Maren Solis calibration debrief in `story/act1.ink`, and add `greet_solis` & `greet_kroll` in `story/vendors.ink`
- [x] 2.2 Recompile `npm run story:build` and add Sector I triad tests in `tests/unit/story/act1Triad.test.ts` verifying compilation, branching choices, trust updates, and zero film-set terms (depends: 2.1)

## 3. Priority 3 — Playable Shift Cycle 01 First-Hub Intro
- [x] 3.1 Build pure-sim `src/sim/npc/shiftIntro.ts` deterministic intro progression state machine (`arrival_lift -> kroll_briefing -> gear_draw -> gate_deploy -> complete`) with `skipIntro` support
- [x] 3.2 Add unit tests `tests/unit/sim/shiftIntro.test.ts` verifying beat ordering, idempotency, snapshot purity, and `skipIntro` bypass (depends: 3.1)

## 4. Verification
- [x] 4.1 Run `npm run typecheck`, `npm run architecture:check`, `npm test`, `npx openspec validate act1-hub-and-corroded-noir`, and `npm run spec:trace` (depends: 1.2, 2.2, 3.2)
