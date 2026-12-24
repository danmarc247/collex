# Verification: NPC and Lore Generation

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Generating lore text deterministically | `tests/unit/sim/traceryLore.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — is 100% deterministic per seed and depth/itemId · pins the seed 12345 station log at the default depth |
| Generating NPC callsigns and barks | `tests/unit/sim/hubNpcSeed.test.ts`, `tests/unit/sim/hubNpcs.test.ts` | Collex-nzwg.2 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
