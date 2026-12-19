## Why

Bead Collex-8xy. The owner asked for the idlekit library for "the incremental style calculation". It was vetted and not adopted: version 0.x, its own loop, scheduler and RNG, and offline progress on wall-clock time, all of which clash with the deterministic fixed-step simulation. The useful idea is small, so we write it ourselves: growth and cost curves as pure, tested functions.

Today every scaled number (XP per level, item stats, prices, enemy health) is a hand-written expression with literals spread over several files. That makes them hard to compare, tune or test for the incremental feel of the game.

## What Changes

- New `src/sim/curves.ts` with named pure curves: linear, geometric, polynomial, stepped, soft-capped, rounding, summed cost of buying n levels (linear and geometric, closed form) and "levels affordable with budget B".
- XP per level and per kill, maximum health, item level scale, calibration and value multipliers, tier 1 weight decay, tier 6 weight, tape and redaction drops, scrap, calibrate and reroll costs, and the stim, gamble and Redaction prices call these curves. Every result is unchanged, proven by old-versus-new tests over levels 1 to 99, tiers 1 to 6 and counts 0 to 200.
- A rule that every scaled number comes from a named curve with its constants in a tuning file.
- No gameplay change. Formulas in `src/sim/systems/combat.ts`, `src/sim/systems/flow.ts`, `src/sim/systems/player.ts` and `src/sim/level/**` are left as follow-ups (listed in tasks.md) because other work is in progress there.

## Capabilities

### New Capabilities
- `growth-curves`: the curve catalogue and the rule that scaled numbers come from it.

### Modified Capabilities

None.

## Impact

- Code: new `src/sim/curves.ts`; call sites in `src/sim/systems/rating.ts`, `src/sim/items/{tuning,stats,tier,drops}.ts`, `src/sim/economy/index.ts`; constants in `src/sim/tuning.ts` and `src/sim/economy/tuning.ts`.
- Tests: `tests/unit/sim/curves.test.ts`. Existing tests, goldens and snapshots are unchanged.
