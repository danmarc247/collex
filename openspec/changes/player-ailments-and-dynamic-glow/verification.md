# Verification Traceability: player-ailments-and-dynamic-glow

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.2):
- Unit suite: `ailments.test.ts` (sim buildup, decay, resistance, ticks, counters, determinism, HUD sync)
- Browser suite: `playerGlow.browser.test.ts` (persistent `PointLight`, baseline/ailment glow, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry defines core ailments with valid positive bounds | `tests/unit/sim/ailments.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — defines burn, poison, and shock in AILMENT_DEFS with valid positive bounds |
| Buildup crosses threshold and activates Burn | `tests/unit/sim/ailments.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — activates burn when buildup crosses threshold and decrements remainingSteps on step |
| Partial buildup decays back to zero after decay delay | `tests/unit/sim/ailments.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — decays partial buildup back to zero after decayDelaySteps |
| Resistance reduces incoming buildup deterministically | `tests/unit/sim/ailments.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — scales incoming buildup by resistance and clamps resistance multiplier to [0.1, 1.5] |
| Worn resistance slows build-up | `tests/unit/sim/resistAffixes.test.ts` | Collex-k0q9.2 | Vitest passed 2026-12-23 |
| Other rolls stay the same | `tests/unit/sim/resistAffixes.test.ts` | Collex-k0q9.2 | Vitest passed 2026-12-23 |
| Saved items load | `tests/unit/sim/resistAffixes.test.ts` | Collex-k0q9.2 | Vitest passed 2026-12-23 |
| Active Burn deals deterministic DoT on tick cadence and expires into immunity | `tests/unit/sim/ailments.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — deals deterministic burn DoT on tick cadence, expires into immunity, and ignores buildup during immunity |
| Active Shock amplifies incoming hit damage | `tests/unit/sim/ailmentEffects.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Active Poison reduces stim healing efficiency | `tests/unit/sim/ailments.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — reduces healing and leech efficiency by 40% while poison is active and deals poison DoT |
| Dodge roll extinguishes active Burn | `tests/unit/sim/act1LiveStep.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Two dodges separated by cooldown clear burn and emit the dodge cleanse event. |
| Stim cleanses active Poison and grants immunity | `tests/unit/sim/ailments.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — cleanses active poison on stim and grants immunitySteps |
| Identical seeds and actions yield identical ailment state | `tests/unit/sim/ailments.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — is strictly deterministic across identical seeds and action sequences |
| Player PointLight exists once and never casts shadows | `tests/unit/engine/playerGlow.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — owns one persistent k04_player_light with castShadow === false and syncs in place |
| Low HP shifts baseline player glow toward warning pulse | `tests/browser/actors.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. At 25% health, six WebGL 2 frames shifted the player light toward red and pulsed above baseline within the emissive limit. |
| Active Burn changes player light and TSL glow to flickering sodium-orange | `tests/browser/actors.browser.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — K-04 dynamic player light and ailment emissive glow track live ailments and reducedMotion |
| Active Poison and Shock produce distinct color signatures | `tests/browser/actors.browser.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — K-04 dynamic player light and ailment emissive glow track live ailments and reducedMotion |
| Renderer never mutates ECS ailment state | `tests/browser/actors.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Burn, Poison and Shock snapshots remained identical across actor updates and pipeline renders in Chromium. |
| WebGL 2 fallback renders ailment glow cleanly | Planned check in `tests/unit/sim/ailments.test.ts` | Collex-lmux | Pending implementation |
| HUD displays active ailment chip and clears on expiry | `tests/unit/hud/statusChips.test.ts` and `tests/unit/hud/combatHudFeed.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — renders BURN, POISON, SHOCK chips with buildup %, stacks (×1..×3), remaining seconds, IMMUNE badge, and hides inactive zero-buildup ailments · two burn stacks reach the store and clear on expiry |
