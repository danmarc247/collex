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

## Shatter on bosses (22 Dec 2026, Collex-3ntw)

Problem: Shatter deals 18 + 25 % of the target's current health, whatever the hit that set it off. Zone bosses died in 15 to 21 s with a cold build instead of 47 to 89 s without cold.

| Option | For | Against |
|---|---|---|
| A. No Shatter on bosses | simple | a cold build loses its combo in the most important fight |
| B. Only a smaller health share | one number | a hit of 1 damage still does as much as a strong one |
| C. Smaller share, and a cap by the hit that set it off | weak hits do little, strong hits matter | two numbers |

Chosen: **C**, by the coordinator, with 4 % and 1.5 times the hit as the start. The goal: at most 20 % faster than the same build without cold, and not under 60 s because of cold.

Zone bosses of Sectors II and III (seven zones), scripted player who never dies and uses the skills whenever they are ready, medians of 6 seeds:

| Build | No cold | 4 % / 1.5 | 4 % / 1.0 | 4 % / 0.5 (chosen) |
|---|---|---|---|---|
| Cryo Vent, baton | 53 to 93 s | 11 to 15 % faster | 8 to 10 % | 4 to 7 % |
| Cryo Vent, halberd | 60 to 101 s | 16 to 23 % | 11 to 16 % | 5 to 10 % |
| Cryo Vent and Hydraulic Surge, baton | 50 to 89 s | 8 to 11 % | 5 to 10 % | 0 to 6 % |
| Cryo Vent and Hydraulic Surge, halberd | 47 to 86 s | 13 to 18 % | 8 to 12 % | 2 to 7 % |

1.5 misses the 20 % in Bloom Gallery with the halberd (23 %). 1.0 holds the 20 %, but takes three fights that last 60 s or more without cold below 60 s. 0.5 leaves one: Polarized Prism with the halberd, 60 to 55 s.

Some fights are under 60 s without any cold, because skills alone make them shorter; the boss health was measured with the weapon only. No limit on cold can change that (Triptych Monolith and Polarized Prism).
