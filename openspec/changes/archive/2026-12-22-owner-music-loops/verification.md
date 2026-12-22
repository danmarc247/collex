# Verification for owner-music-loops

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Empty folder | `tests/unit/game/ownerMusic.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — an empty folder requests nothing and still names the slot |
| Label | `tests/unit/audio/musicPlayer.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — the audition label starts as "none (drop .mp3 into public/music/)" |
| Switching | `tests/unit/audio/ownerLoop.test.ts`, `tests/browser/ownerLoop.browser.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — the old loop ramps to 0 and stops at 1.1 s; Chromium renders a level crossfade |
| Same track | `tests/unit/audio/ownerLoop.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — asking again creates no source and requests no file |
| Interrupted fade | `tests/browser/ownerLoop.browser.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — Chromium renders the second loop falling from 0.5 s of its fade-in without a jump |
| Clamp | `tests/unit/audio/musicPlayer.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — setVolume(2.5) targets 1 and setVolume(-0.5) targets 0 |
| Stop | `tests/unit/audio/musicPlayer.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — the label reads stopped and the source ends after the fade |
| Slot count | `tests/unit/game/musicSlots.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — 41 distinct slots: 1, 5, 16, 17, 1, 1 |
| Every zone has a zone and a boss slot | `tests/unit/game/musicSlots.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — every tileset maps to a listed slot and every zone boss has one |
| Missing slot | `tests/unit/audio/ownerLoop.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — the zone loop fades in 1.1 s and the missing boss file is not requested |
| Old names ignored | `tests/unit/game/ownerMusic.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — default.mp3, hub.mp3 and calm files are never requested |
| Title and credits | `tests/unit/game/musicSlots.test.ts`, `tests/unit/game/ownerMusic.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — menu, credits and hub each request only their own file |
| Hub | `tests/unit/game/musicSlots.test.ts`, `tests/unit/audio/ownerLoop.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — each Outpost tileset maps to hub_1 to hub_5; hub_3.mp3 loops |
| Zone and boss | `tests/unit/game/musicSlots.test.ts`, `tests/unit/game/audioMix.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — 30 m in, 45 m out, back to the zone loop when the boss dies |
| Capstone | `tests/unit/game/musicSlots.test.ts`, `tests/unit/game/audioMix.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — the capstone is marked in the mix and picks boss_cobalt_leviathan |
| Finale | `tests/unit/game/ownerMusic.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — ensemble and sovereign play the boss loop, the defeat plays won.mp3 |
| Refused finale | `tests/unit/game/ownerMusic.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — a refusal ending is silent and never picks won.mp3 |
| Endless floor | `tests/unit/game/musicSlots.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — the slot follows the tileset alone, white_void included |
| Slider at zero | `tests/unit/audio/ownerLoop.test.ts`, `tests/unit/game/ownerMusic.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — volume zero requests nothing |
| Collapse | `tests/unit/audio/ownerLoop.test.ts`, `tests/unit/game/ownerMusic.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — the Collapse picks no slot and fades out in 0.35 s |
| Decoded cap | `tests/unit/audio/ownerLoop.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — the first loop is disconnected before the third one loads |
| Oversized file | `tests/unit/audio/ownerLoop.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — one warning names the file, nothing plays and it is not requested again |
| Debug line | `tests/browser/debugView.browser.test.ts`, `tests/unit/game/ownerMusic.test.ts` | Collex-2now | PASS 2026-12-22 at 9197c9d0 — the LIVE STATE tab shows the slot line; an empty folder reports "missing" |
