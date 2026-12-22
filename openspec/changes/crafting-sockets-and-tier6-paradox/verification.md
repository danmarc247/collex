# Verification Traceability: crafting-sockets-and-tier6-paradox

Planned test targets:
- Unit suite: `crafting.test.ts` (Lens Gems, Cue Cores, Rig Calibration 0-15, Dubbing rerolls, Tier 6 Paradox cap-breaks)
- Browser suite: `craftingPanel.browser.test.ts` (UI integration and WebGL 2 fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Socketing Sodium Overdrive increases attack speed and thermal conversion | `tests/unit/sim/craftingParadox.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — Sodium Overdrive provides +15.0% attack speed and 25.0% thermal conversion without float drift |
| Equipping Cut to Black Cue Core grants massive crit multiplier with resource penalty | `tests/unit/sim/craftingParadox.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — Cut to Black Cue Core grants +120.0% crit multiplier and -30.0% energy regeneration |
| Upgrading rig calibration from level 0 to level 15 scales base armor and max shield | `tests/unit/sim/craftingParadox.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — scales base armor by +150 and max shield by +300 from level 0 to level 15 |
| Rerolling gear affixes with Dubbing consumes item and updates affix rolls deterministically | `tests/unit/sim/craftingParadox.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — rerolls affixes deterministically with seed 42, consumes 1 dubbing, and respects lock protection |
| Equipping a Tier 6 Unredacted Paradox affix breaks normal critical hit cap | `tests/unit/sim/craftingParadox.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — Overcapped Singularity breaks 100% crit cap (145%) and triggers deterministic overcrit cascade |
