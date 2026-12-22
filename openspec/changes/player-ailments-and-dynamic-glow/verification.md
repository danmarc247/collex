# Verification Traceability: player-ailments-and-dynamic-glow

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.2):
- Unit suite: `ailments.test.ts` (sim buildup, decay, resistance, ticks, counters, determinism, HUD sync)
- Browser suite: `playerGlow.browser.test.ts` (persistent `PointLight`, baseline/ailment glow, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry defines core ailments with valid positive bounds | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Buildup crosses threshold and activates Burn | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Partial buildup decays back to zero after decay delay | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Resistance reduces incoming buildup deterministically | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Active Burn deals deterministic DoT on tick cadence and expires into immunity | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Active Shock amplifies incoming hit damage | `tests/unit/sim/ailmentEffects.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Active Poison reduces stim healing efficiency | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Dodge roll extinguishes active Burn | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Stim cleanses active Poison and grants immunity | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Identical seeds and actions yield identical ailment state | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Player PointLight exists once and never casts shadows | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Low HP shifts baseline player glow toward warning pulse | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Active Burn changes player light and TSL glow to flickering sodium-orange | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Active Poison and Shock produce distinct color signatures | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| Renderer never mutates ECS ailment state | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| WebGL 2 fallback renders ailment glow cleanly | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| HUD displays active ailment chip and clears on expiry | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
