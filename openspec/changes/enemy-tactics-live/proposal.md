## Why

The owner wants every enemy decision to run through the Sutra rule engine (`@yantra-core/sutra`) and every enemy movement through Yuka steering (`yuka`). Both are installed and wrapped in `src/sim/ai/`, but the running game never calls them: intent and movement are hand-written inside `src/sim/systems/enemies.ts`. This change makes the live enemy loop use the adapters without changing attack phases, telegraphs, damage or timings.

## What Changes

- A tactics stage in the enemy system asks the Sutra rule tree for an intent (advance, strike, flank, kite, retreat, rally_pack, boss_surge) and caches it in a new `Tactic` trait.
- Intents are re-evaluated on a staggered cadence of 8 steps per enemy, offset by entity index, and once on the first awake step.
- Chase movement is produced by Yuka steering behaviours (seek, arrive, flee, separation) driven by the cached intent. The flow field still provides the path around walls; collision and velocity integration are unchanged.
- New rules: pack members join an elite's rally; an elite's rally lasts at most 60 steps after waking.
- The runner's hand-coded sideways drift is replaced by the Sutra flank intent.

No new packages. Out of scope: hub NPCs (they have no decision logic yet), encounter spawning, new attacks, tuning of existing timings.

## Capabilities

### New Capabilities
- `enemy-tactics`: tactical intents, their priority, cadence, steering per intent, determinism and budget.

### Modified Capabilities

None.

## Impact

- Code: `src/sim/ai/sutraRules.ts`, `src/sim/ai/yukaAgent.ts`, `src/sim/systems/tactics.ts` (new), `src/sim/systems/enemies.ts`, `src/sim/systems/combat.ts` (spawn adds the trait), `src/sim/traits.ts`.
- Tests: `tests/unit/sim/tactics.test.ts`.
- Players notice elite packs gathering for up to one second after waking, wounded heretics backing off, runners flanking only when their pack is around them, and a faster boss below 45 % health.
