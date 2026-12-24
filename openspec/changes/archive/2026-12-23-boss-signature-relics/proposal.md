# Proposal: Boss signature relics

## Why

There is no reason to fight a particular boss again, and most special items do not play differently:

- The 12 relics share two effects. `static_debt`, on four of them, is never checked in combat, and `second_take` is not implemented.
- `sodium_overdrive` promises to blind enemies and only leaves paint.
- Sector II boss items change name and text only; the barrier they describe does not exist.
- Sector III reward tables exist and are never rolled.

Items that change how a skill or weapon behaves are what gives a loot game its builds, and a known source gives a goal.

## What Changes

- Each zone boss has two signature relics that only it drops.
- Each signature relic changes how a weapon or skill behaves.
- The world overview lists what a boss can drop and what was already found.
- Repeated kills without a signature relic raise the chance.

## Capabilities

### New Capabilities
- `boss-signature-relics`: drop rule, behaviour rule, overview.

### Modified Capabilities
- None.

## Out of scope

- Item sets. They push everybody into a few finished outfits.
- General tier chances and pity (`progressive-rarity-unlock-pacing`).
- The boss fights themselves (`six-boss-archetypes`, `sector3-*` to `sector5-*`).

## Owner decision, 21 Dec 2026

Wanted, starting with the three Sector I bosses. The agent picks relics and effects within the rarity gates; the look of the effects is signed off from a clip.

## Impact

- `src/sim/items/bases.ts`, `src/sim/items/flavor.ts`, `src/sim/systems/combat.ts`, `src/sim/systems/skills.ts`, `src/sim/systems/flowBoss.ts`, world overview in the HUD.
- No new package or asset source.
