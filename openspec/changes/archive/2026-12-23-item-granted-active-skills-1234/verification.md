# Verification Traceability: item-granted-active-skills-1234

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Keyboard, HUD click, and gamepad chord map to skill1..skill4 actions | `tests/unit/engine/inputSkills.test.ts`, `tests/unit/game/skillInput.test.ts` | Collex-lmux | Vitest passed 2026-12-23 at 27a388fa — keys, gamepad chords and dock clicks reach the simulation |
| Equipping an item auto-assigns its granted skill to the first free slot | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — equipping an item auto-assigns its granted skill to the first free slot 0..3 |
| Player swaps granted skills between hotbar slots | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — swapSkillSlots and assignSkill rebind granted skills cleanly across slots 0..3 |
| Unequipping a granting item removes the skill and cancels active channeling | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — unequipping a granting item removes its skill and cancels active channeling immediately |
| Socketing a lens or cue module grants its skill through the host item | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — socketing a lens or cue module grants its skill through the host Rig Frame |
| Skill cast spends energy, advances phases, and emits skill events | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — enforces energy cost, advances windup/active/recovery phases, and emits skillCast, skillHit, and skillReady |
| Multi-charge skill casts sequentially and recharges deterministically | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — multi-charge skill spends charges across consecutive casts and recharges deterministically |
| Dodge cancels a dodge-cancelable skill and runs remain deterministic | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — dodge cancels dodge-cancelable skills in recovery, blocks non-cancelable skills, and runs stay deterministic |
| HUD skill bar shows radial cooldown, charge badge, energy-dim, and granting tooltip | `tests/browser/hudPolish.browser.test.ts` | Collex-yvd4 | Vitest browser passed 2026-12-23 at 27a388fa — the live dock shows cooldown, charges, missing energy and the granting gear on hover and focus |

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/browser/hudPolish.browser.test.ts`
- `tests/unit/engine/inputSkills.test.ts`
- `tests/unit/game/skillInput.test.ts`
- `tests/unit/sim/skills.test.ts`

Existing review captures include [Action bar](../../../../docs/engineering/media/decisions/ui_improved_tactical_hud.png), [Granting item tooltip](../../../../docs/engineering/media/decisions/skill-tooltip.png).

## Full verification

On 23 December 2026, `npm run verify` passed on an isolated copy of `baa735af` with the Cryo Vent test fixture from `db41f658`. The Outpost-04 transition test also captured screenshots at 1440 × 900 after its two-zone check. The run passed 5,313 unit tests, 1,010 Chromium tests, the production build, all 105 Playwright cases and all 177 OpenSpec validations. Five unit tests and ten browser tests were skipped. One unit test was marked todo.
