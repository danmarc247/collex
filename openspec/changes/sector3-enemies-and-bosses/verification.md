# Verification Traceability: sector3-enemies-and-bosses

Planned test targets:
- Unit suite: `enemies.test.ts` (sentinels, casters, stalkers, wardens, affixes, zone bosses, capstone beam-split, determinism)
- Browser suite: `sector3Enemies.browser.test.ts` (TSL refractive shaders, boss telegraph rendering, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Refractive Sentinel deflects front-facing attacks | `tests/unit/sim/act3GalleryRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — deflects front-facing attacks within 45 degrees on Refractive Sentinel without taking damage |
| Prism Caster splits incoming energy bolt | `tests/unit/sim/act3GalleryRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — fractures incoming energy bolts on Prism Caster into 3 secondary scatter projectiles with reduced damage |
| Optic Stalker breaks stealth on ambush strike | `tests/unit/sim/act3GalleryRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — drops Optic Stalker stealth on ambush strike, applying vulnerability debuff and burst damage |
| Monolith Warden deploys barrier field | `tests/unit/sim/act3GalleryRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — deploys an immovable blocking energy barrier when Monolith Warden falls below 50% HP |
| Elite enemy spawns with Prism-Shielded affix | `tests/unit/sim/act3GalleryRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — grants Prism-Shielded periodic invulnerability pulses that reflect incoming status buildup |
| Zone Boss executes refraction phase transition | `tests/unit/sim/act3GalleryRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — triggers invulnerable refraction phases and summons sentinels at 75%, 50%, and 25% HP on Zone Bosses |
| Capstone Boss telegraphs and fires split laser | `tests/unit/sim/act3GalleryRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — completes Capstone Boss laser telegraph after 1.5s (90 steps) and fires 3 converging beams hitting targets in path |
| Determinism check across identical seed runs | `tests/unit/sim/act3GalleryRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — produces identical enemy positions, health values, and telegraph timers across 1,000 steps with seed 42 |
| A wall is seen where it blocks | `tests/unit/fx/sectors/sector3Effects.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — one column stands on every floor cell the barrier closes, and all are gone when the way is free |
| A cloaked enemy stays fair | `tests/unit/actors/cloak.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — fully visible in the 30 steps before every hit |
