# Design: Clean layer boundaries

## Rules and where they live

| Border | Dependency-cruiser and OPA rule |
|---|---|
| sim imports no engine, game or `three` | `sim-no-engine-or-game`, `sim-no-three` |
| engine imports no game and no sim | `engine-no-game`, `engine-no-sim` |
| view imports no HUD and no story | `view-no-hud`, `view-no-story` |
| story imports no HUD and no view | `story-no-projection` |
| HUD imports no story | `hud-no-story` |
| HUD imports `three` only in `hud/character/rigViewport/` | `hud-three-preview-only` |
| HUD reads view data only in the 3D figure, the boss name, the map art and the debug menu | `hud-view-readers-only` |

`scripts/architecture-layers.ts` holds the same borders for the import scan and the Markdown report. Two further rules exist only in dependency-cruiser: `game-uses-local-session` lets only `src/game/contracts/simTransport.ts` run steps and commands, and `presentation-uses-observations` keeps ECS traits out of presentation code.

Shared types live in `src/game/contracts/`. That folder imports nothing from HUD, view, story or `three`.

## Decisions of 24 December 2026

- **The HUD may read simulation data.** The first draft wanted no `src/sim` import in the HUD at all. The later rule of `local-simulation-and-sector-boundaries` replaced it: the HUD reads observations and item tables, and it can neither step the simulation nor send commands past the session. Copying every item text into the HUD store would double the data without a gain.
- **No `index.ts` in every folder.** The change would touch several hundred imports and alter nothing a player or a test can see. The work stays in Collex-ryi, which first has to decide which files count as contracts.
- **The HUD's existing view readers stay listed.** A new HUD file that imports the view fails the check; the list may only shrink.
- **The full verification run is not a scenario here.** `npm run verify` guards every change.

## Risks

A rule in three places can drift. `tests/unit/architecture/layerRules.test.ts` compares the import scan with dependency-cruiser on the same pairs of files, and `engineering/policies/architecture_test.rego` holds the same pairs for OPA.
