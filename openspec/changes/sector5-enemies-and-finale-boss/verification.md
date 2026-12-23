# Verification Traceability: sector5-enemies-and-finale-boss

Planned test targets:
- Unit suite: `sector5.test.ts` (weaver blink/tether, arbiter shield, hound pounce, multi-phase boss state, paradox rewards)
- Browser suite: `sector5.browser.test.ts` (Wet Room boss rendering, TSL materials, ending transition, `?forceWebGL=1`)

The [Arbiter warning captures](../../../docs/engineering/combat-warnings.md)
show the eight full-length lanes on `780f8148`. The sidestep test checks the
original warning against every projectile endpoint.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Synaptic weaver teleport strike and tether | `tests/unit/sim/act5CollapseRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — executes deterministic Synaptic Weaver teleport blink when distance exceeds threshold and stacks anomaly buildup |
| Astrolabe arbiter kinetic shielding and orbital barrage | `tests/unit/sim/act5CollapseRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — deflects HP damage on Astrolabe Arbiter while kinetic shield holds and fires orbital barrage on break |
| Void fracture hound pounce and temporal distortion | `tests/unit/sim/act5CollapseRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — spawns a 60-step temporal distortion field on Void Fracture Hound pounce that slows player movement |
| Phase 1 wet room containment breach and resonance shockwaves | `tests/unit/sim/act5CollapseRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — transitions at 75% (Phase 1 resonance shockwaves), 40% (Phase 2 dimensional folding), and 0% (Phase 3 singularity) |
| Phase 2 dimensional folding and void shard summons | `tests/unit/sim/act5CollapseRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — transitions at 75% (Phase 1 resonance shockwaves), 40% (Phase 2 dimensional folding), and 0% (Phase 3 singularity) |
| Phase 3 terminal core exposure and final overload | `tests/unit/sim/act5CollapseRoster.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — runs the Phase 3 exposed singularity for exactly 300 steps before triggering final victory sequence |
| Granting Tier 5/6 Paradox rewards on boss defeat | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7tlk | PASS 2026-12-22 at 69d48966 — Owner approved first-defeat payout 2026-12-22. Five items and currency arrived on step 300. Friction gated tier 6 and critical damage. Reload, equipment refresh, full bag and repeat victory passed. |
| Triggering final ending transition sequence | Planned check in `tests/unit/sim/act5CollapseRoster.test.ts` | Collex-lmux | Pending implementation |
| Every bolt of a barrage has a lane | `tests/unit/fx/sectors/sector5Effects.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — eight marked lanes for the whole warning, and every bolt flies along one |
