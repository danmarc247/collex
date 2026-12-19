# Verification Traceability: player-ailments-and-dynamic-glow

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.2):
- Unit suite: `ailments.test.ts` (sim buildup, decay, resistance, ticks, counters, determinism, HUD sync)
- Browser suite: `playerGlow.browser.test.ts` (persistent `PointLight`, baseline/ailment glow, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry defines core ailments with valid positive bounds | Planned unit test (ailments) | TBD | Pending implementation |
| Buildup crosses threshold and activates Burn | Planned unit test (ailments) | TBD | Pending implementation |
| Partial buildup decays back to zero after decay delay | Planned unit test (ailments) | TBD | Pending implementation |
| Resistance reduces incoming buildup deterministically | Planned unit test (ailments) | TBD | Pending implementation |
| Active Burn deals deterministic DoT on tick cadence and expires into immunity | Planned unit test (ailments) | TBD | Pending implementation |
| Active Shock amplifies incoming hit damage | Planned unit test (ailments) | TBD | Pending implementation |
| Active Poison reduces stim healing efficiency | Planned unit test (ailments) | TBD | Pending implementation |
| Dodge roll extinguishes active Burn | Planned unit test (ailments) | TBD | Pending implementation |
| Stim cleanses active Poison and grants immunity | Planned unit test (ailments) | TBD | Pending implementation |
| Identical seeds and actions yield identical ailment state | Planned unit test (ailments) | TBD | Pending implementation |
| Player PointLight exists once and never casts shadows | Planned browser test (playerGlow) | TBD | Pending implementation |
| Low HP shifts baseline player glow toward warning pulse | Planned browser test (playerGlow) | TBD | Pending implementation |
| Active Burn changes player light and TSL glow to flickering sodium-orange | Planned browser test (playerGlow) | TBD | Pending implementation |
| Active Poison and Shock produce distinct color signatures | Planned browser test (playerGlow) | TBD | Pending implementation |
| Renderer never mutates ECS ailment state | Planned browser test (playerGlow) | TBD | Pending implementation |
| WebGL 2 fallback renders ailment glow cleanly | Planned browser test (playerGlow) | TBD | Pending implementation |
| HUD displays active ailment chip and clears on expiry | Planned unit test (ailments) | TBD | Pending implementation |
