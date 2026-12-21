# Proposal: Replay goals after the finale

## Why

After the finale the plan is to replay all 15 Zones at level 30. As planned this offers the same fights at the same strength, with no choice of difficulty, no variation, no record to beat and no new reward. At level 30 there is no XP to gain either.

This change adds goals to that replay. It stays inside the owner's rule: 15 Zones, level 30, no endless mode, no rising depth.

## What Changes

- Three threat settings for replayed Zones.
- Zone conditions: before a replay the player may add up to three, each with a cost and a reward.
- A personal record per Zone and boss.
- A rematch with each beaten boss from the outpost.

## Capabilities

### New Capabilities
- `replay-goals`: threat, conditions, records, rematches.

### Modified Capabilities
- None.

## Out of scope

- Endless floors, seasons, rankings and online records. `endless-stacks-and-modifiers` contradicts the owner's rule and should be closed.
- Levels above 30.
- A difficulty choice for the first campaign run.

## Open for the owner

- The owner's rule names free roam as the current endgame. Is this extension wanted, and only after Sectors IV and V and the finale can be played?

## Impact

- Zone deploy in `src/sim/systems/flowZone.ts`, enemy and drop scaling, `src/sim/save.ts`, world overview and outpost gate.
- No new package or asset source.
