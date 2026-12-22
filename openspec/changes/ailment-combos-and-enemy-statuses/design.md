# Design: Enemy Ailments and Cross-Elemental Combos

## Architecture & Systems
- **Simulation (`src/sim/`)**:
  - Add enemy ailment components and deterministic combo check routines to `src/sim/systems/`.
  - Maintain absolute determinism: all buildup calculations, decay ticks, and combo trigger checks operate entirely on fixed time steps (`1/60 s`) and seeded RNG / deterministic state.
- **Renderer (`src/engine/` & `src/game/`)**:
  - Implement TSL shader materials and particle bursts for Overload, Slag, and Shatter detonations.
  - Support fallback rendering via `?forceWebGL=1`.

## Skills Applied
- `game-systems`
- `threejs-webgpu-tsl`
- `test-strategy`

## Ailments in play, and bosses (22 Dec 2026, Collex-3ntw)

Problem: nothing built up ailments on real enemies. Once connected, shock raised all damage by up to 60 %, and zone bosses died in 50 to 66 s with the baton; the target is 60 to 180 s.

| Option | For | Against |
|---|---|---|
| A. Full effect on bosses, more boss health | one rule | fights without shock (halberd) get too long |
| B. Bosses immune | simple | the player's build does nothing in the most important fight |
| C. Bosses take a limited effect | ailments still matter, both weapons stay in range | one more rule, so the texts must say it |

Chosen: **C**, by the coordinator, starting at 25 % and lowered in steps of 5 % until every boss lasted 60 s. The limits are in `src/sim/systems/bossAilmentLimits.ts`; the texts (`ailmentTexts.ts`) read the same constants.

Zone bosses of Sectors I to III, scripted player with gear of the zone's level, median of 6 seeds:

| Weapon | Before | Limit 25 % | 20 % | 15 % (chosen) |
|---|---|---|---|---|
| Baton, shortest (Polarized Prism) | 70 s | 58 s | 58 s | 61 s |
| Baton, longest (Sodium Lightbox) | 126 s | 98 s | 101 s | 106 s |
| Halberd, all nine | 93 to 155 s | 94 to 155 s | 94 to 155 s | no shock, not measured again |

Time to kill others with the baton, the largest change: normal enemies 4.0 to 3.5 s (Corroded Noir) and 2.7 to 2.2 s (Subdeck Media), elites 12.3 to 8.4 s (Corroded Noir). From Sector II on, normal enemies die as fast as before. The halberd changes nothing.
