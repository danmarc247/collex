# Verification for refusal-music-loop

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Empty folder | `tests/unit/game/ownerMusic.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — an empty folder requests nothing and still names the slot |
| Label | `tests/unit/audio/musicPlayer.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — the audition label starts as "none (drop .mp3 into public/music/)" |
| File list | `tests/unit/game/musicSlots.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — CUSTOM_MUSIC.md lists exactly these files |
| Slot count | `tests/unit/game/musicSlots.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — 42 distinct slots |
| Every zone has a zone and a boss slot | `tests/unit/game/musicSlots.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — every tileset maps to a listed slot and every zone boss has one |
| Title and credits | `tests/unit/game/musicSlots.test.ts`, `tests/unit/game/ownerMusic.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — menu, credits and hub each request only their own file |
| Hub | `tests/unit/game/musicSlots.test.ts`, `tests/unit/audio/ownerLoop.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — each Outpost tileset maps to hub_1 to hub_5; hub_3.mp3 loops |
| Zone and boss | `tests/unit/game/musicSlots.test.ts`, `tests/unit/game/audioMix.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — 30 m in, 45 m out, back to the zone loop when the boss dies |
| Capstone | `tests/unit/game/musicSlots.test.ts`, `tests/unit/game/audioMix.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — the capstone is marked in the mix and picks boss_cobalt_leviathan |
| Finale | `tests/unit/game/ownerMusic.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — ensemble and sovereign play the boss loop, the defeat plays won.mp3 |
| Refused finale | `tests/unit/game/ownerMusic.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — refused.mp3 under the last words and at the prompt, silent in between, never won.mp3 |
| Endless floor | `tests/unit/game/musicSlots.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — the slot follows the tileset alone, white_void included |
| Slider at zero | `tests/unit/audio/ownerLoop.test.ts`, `tests/unit/game/ownerMusic.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — volume zero requests nothing |
| Collapse | `tests/unit/game/ownerMusic.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — running and hold are silent, the prompt plays refused.mp3 |
| Hidden tab | `tests/browser/audio.browser.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — hiding the page pauses play and suspends the shared context until visible |
| Prompt after the Collapse | `tests/unit/game/collapseAudio.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — wakes once at the prompt with effects and ambience 0 and master unchanged |
| Before unlock | `tests/browser/audio.browser.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — before the first click the context stays suspended and updates play nothing |
| Halfway | `tests/unit/game/collapseTimeline.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — halfway through the collapse the master gain and sine sweep have independent targets |
| Snap | `tests/unit/game/collapseTimeline.test.ts` | Collex-pdi5 | PASS 2026-12-22 at 8e3e4443 — audio hard-mutes once, late in the snap, and dispose does not mute twice |
