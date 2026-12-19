# Design: Narrative Acts II to V Ink Branches

## Approach
Extend the Ink story files under `story/` to cover Acts II through V, integrating with ECS narrative state and HUD dialog stores.

## Affected Modules & Systems
- `story/`: Add act2.ink, act3.ink, act4.ink, act5.ink, and hub operator branching logic.
- `src/sim/`: Narrative and faction state integration.
- `src/game/`: Dialog HUD rendering and choice selection.

## AGENTS.md Compliance
- Follows fixed-step determinism in `src/sim`.
- Uses `inkjs` as declared in AGENTS.md.
