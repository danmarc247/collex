# Proposal: Polish Onboarding, Finale Parity, Late Hazards, Grading & Story Audio

## Why
Owner review on 25 December 2026 requested four player-facing improvements plus a full pass over class and build edge-case bugs:
1. Wire the already-authored `#sfx:` and `#mood:` Ink tags into live diegetic audio and ambience ducking.
2. Tighten weapon-class parity and climactic threat on the Pale Sovereign finale.
3. Graduate Sector IV–V floor hazards and restrained per-tileset colour grading into regular campaign play.
4. Introduce features more gradually for new games — de-cluttering Prologue HUD chrome and stopping the first Outpost-04 NPC/vendor interactions from overwhelming a level-1 player with 0 Scrip.

## Scope
- `story` delta: `#sfx:` one-shot foley playback and `#mood:` (`hush`/`hold`/`void`) ambience ducking.
- `hub-bleach-and-bleached-space` & `sector5-hub-and-collapse-zones` deltas: Sector IV–V floor hazards enabled in regular campaign play (`LATE_ZONE_HAZARDS_IN_PLAY = true`).
- `tileset-grading` delta: restrained per-tileset colour grading active in regular play (with `?grade=0` opt-out; neutral on title, world map, and `reference`; `?test=1` opt-in so golden screenshots stay unchanged).
- `hud-widgets` delta: 4-stage progressive onboarding disclosure (Stages 0–3, bypassing to Stage 3 in `?test=1`, Debug, or veteran saves) plus non-hijacking first-arrival Outpost-04 NPC talks and a compact first-visit Merchant view.
- Pale Sovereign parity tuning (stays within existing `sector5-enemies-and-finale-boss` and `finale-stage` specs) and 18 verified class/build edge-case bug fixes.
