# Proposal: Combat fairness limits

## Why

Several ways to lose health give no chance to react:

- A volatile elite explodes at the moment it dies: 4.2 m radius, 1.65 times its hit, no warning (`src/sim/systems/combat.ts`, volatile branch).
- Nothing limits how many hits land together. There is no protection after a hit and no limit on attackers, so a woken pack can hit in one step.
- Computed from the live formulas, the strongest hit of the Sector II capstone boss takes about 87 % of health at level 10 without armour, and about 50 % with matching gear.
- Runner, drone and hound attacks warn for 18 steps (0.3 s), and burn auras have no ground marker.

## What Changes

- Death explosions get a marked delay.
- A short grace period after a heavy hit, and a limit on simultaneous melee attackers.
- An upper limit for one hit against a character at the enemy's level.
- A minimum warning time and a visible marker for every damaging area.

## Capabilities

### New Capabilities
- `combat-fairness`: warnings, hit limit, grace period, attacker limit.

### Modified Capabilities
- None.

## Out of scope

- Hazards that are not drawn (`Collex-g8eb`) and false boss markers (separate bug bead).
- The 12 affix effects themselves (the change `rare-enemy-affix-system` was withdrawn on 23 December 2026).
- The look of markers (`combat-feel-hitstop-and-telegraphs`).

## Open for the owner

- The limits make crowds less deadly. Sign-off by playing a foundry floor before and after.

## Impact

- `src/sim/systems/combat.ts`, `src/sim/systems/enemies.ts`, `src/sim/systems/tactics.ts`, `src/sim/tuning.ts`, `src/game/view/fx/`.
- No new package or asset source.
