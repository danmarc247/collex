# Verification Traceability: weapon-rail-rifle-precision

Planned test targets:
- Unit suite: `tests/unit/railRifle.test.ts` (Tiers 1–6 stats, piercing, stillCritPct ramp, telegraph interruption, variants)
- Browser suite: `tests/browser/railRifle.browser.test.ts` (TSL rail-tracer rendering, render sync, ?forceWebGL=1)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Tier 1 to 3 rail-rifle stats and piercing raycast | Planned check in `tests/unit/rulebook/weapons.test.ts` | Collex-lmux | Pending implementation |
| Crit ramp accumulation while stationary | Planned check in `tests/unit/rulebook/weapons.test.ts` | Collex-lmux | Pending implementation |
| Interrupting an enemy telegraph at long range | Planned check in `tests/unit/rulebook/weapons.test.ts` | Collex-lmux | Pending implementation |
| Tier 6 Singularity Core gravitational pull | Planned check in `tests/unit/rulebook/weapons.test.ts` | Collex-lmux | Pending implementation |
| Rail-tracer rendering and cleanup | Planned check in `tests/unit/rulebook/weapons.test.ts` | Collex-lmux | Pending implementation |
