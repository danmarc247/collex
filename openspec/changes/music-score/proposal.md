## Why

Bead Collex-xrj, item 7: `musicPlayer.playFor` has no caller and `public/music/` holds only a README and a manifest, so the game has no music. `as-built-baseline/music-player` records the player as reachable only from the debug view. The owner wants a layered score per tileset family that follows the flow state (hub, sector calm, combat, boss, collapse).

Conflict to resolve first: `GAME.md` lists music as out of scope ("The owner supplies it later; agents add none, generated or sourced"), and `public/music/manifest.json` has the policy `generatedMusic: false`. This change therefore specs the machinery (state machine, stem layout, crossfades, ducking, setting, memory and load rules) and keeps the audio itself owner-supplied. It does not ask any agent to compose, generate or source a track. If the owner wants generated placeholder stems (Tone.js is the allowed tool in `.agents/skills/game-audio`), that is a separate decision recorded in `design.md` and in `GAME.md` before any agent writes one.

Part of this is already specced and is not repeated: file lookup order, loop and 1.1 s crossfade of a single track, missing-file memory, local audition (`as-built-baseline/music-player`); ambience ducking for menus (`as-built-baseline/audio-ducking`). This change adds what those lack: more than one stem per slot, a state machine driven by the game, a music volume, ducking of the music, and the call from the game.

## What Changes

- A pure music director (`src/game/musicDirector.ts`) turns game facts (flow state, combat level, boss awake, dialogue open, menu open, collapse phase, slot) into a target state with hysteresis.
- A stem layout for the owner's files: per slot a `calm` and a `combat` stem of equal length that start together; one `boss` loop; hub slots calm only.
- The music player gains stems (`playSlot(slot)`, `setState(state)`), per-stem gains, a music bus with its own volume and duck, and an LRU cache with a memory cap.
- The game calls the director once per frame and loads music only after the first playable frame and the first input gesture.
- A music volume in the settings (`AudioVolumes.music`).

## Capabilities

### New Capabilities
- `adaptive-music`: slots, stems, state machine, crossfades, ducking, volume, load timing, memory.

### Modified Capabilities

None in `openspec/specs/`. On archive, the requirement "Reachable only from the debug view" of `as-built-baseline/music-player` is superseded; the other requirements of that capability stay and apply to each stem.

## Impact

- Code: `src/game/musicDirector.ts` (new, pure), `src/engine/audio/musicPlayer.ts`, `src/engine/audio/api.ts` (`music` volume), `src/game/game.ts` (one call per frame), `src/game/storage.ts`, `src/game/hud/state.ts` and the settings panel (one slider), `public/music/manifest.json` and `public/music/README.md` (stem names).
- Tests: `tests/unit/audio/musicDirector.test.ts`, `tests/unit/audio/musicPlayerStems.test.ts` (fake context), `tests/browser/music.browser.test.ts`.
- No new package. No audio file is added by this change.
- Sound change: owner sign-off (AGENTS.md rule 13, and `GAME.md` music stays out of scope until the owner says otherwise).
