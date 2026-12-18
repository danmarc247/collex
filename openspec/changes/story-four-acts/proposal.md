## Why

`GAME.md` enables story, and `docs/design-bible.md` gives four acts, vendors, the Hangar-00 script and the Collapse, but the game has no text, no state and no way to tell any of it. This change writes the story of Collex in ink, wires it to the simulation through a small story director, and specifies how the story behaves. It serves pillar 3 (the staging shows) directly: the story is where the game admits it is staged, deadpan.

## What Changes

- A complete ink story in `story/`: 17 titled chapters told out of order across the four acts, three endings of the refusal plus a non-ending for an obedient player, vendor greetings that shift with trust and knowledge, telescreen and intercom barks for every simulation event that matters, K-03's found takes, K-04's rare one-liners.
- A story director in `src/game/story/` (pure TypeScript over the `inkjs` runtime): reads game numbers into ink variables, visits knots by name, rate-limits and prioritises barks, runs conversations, reports progress for the interface decay, saves and restores.
- A build script, `npm run story:build`, that lints and compiles the ink with the inkjs compiler into `public/story/collex.json`.
- A story bible in `docs/story/`: synopsis in true chronological order, the chapter table, character sheets, motifs, a style guide, the bark table.

Out of scope: wiring the director into boot and the HUD (another module calls the API below), voice acting, translations (ids are stable so i18next can look text up later), the echo lines and the chorus layer of the Collapse audio (the story only colours its last lines), the apartment as a playable scene, any music.

## Capabilities

### New Capabilities
- `story`: the ink story, its variables and unlock rules, the director, the endings.
- `finale`: the Hangar-00 stage, its quiet-window trigger and the real-time Collapse sequence (camera, post step, audio, HUD, the empty title).

### Modified Capabilities

None.

## Impact

- Finale: `src/sim/level/hangar.ts`, `src/sim/systems/stage.ts`, `src/game/collapse.ts`, `src/engine/fx/collapse.ts`, `src/engine/audio/collapse.ts`, `src/game/hud/collapse.ts`; the scene id `hangar` and the event `collapse` join the shared contracts.
- New files: `story/*.ink`, `public/story/collex.json`, `scripts/story-build.mjs` (and its `.d.mts`), `src/game/story/*`, `tests/unit/story/*`, `docs/story/*`.
- `package.json`: one script entry, `story:build`. No new packages (`inkjs@2.4.0` is a pinned default pick).
- The game's boot and HUD modules need a small integration (see `design.md`, "Integration points").
