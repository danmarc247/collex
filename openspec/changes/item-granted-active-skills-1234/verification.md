# Verification Traceability: item-granted-active-skills-1234

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.9):
- Unit suite: `skills` and `inputSkills` (fixed-step skill phases, charges, cooldowns, equip/unequip/socket/swap, dodge-cancel, determinism)
- Browser suite: `skillBar` (HUD `1`–`4` radial cooldown sweep, charge badges, energy-dim state, granting-item tooltip, clickable slots, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Keyboard, HUD click, and gamepad chord map to skill1..skill4 actions | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
| Equipping an item auto-assigns its granted skill to the first free slot | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — equipping an item auto-assigns its granted skill to the first free slot 0..3 |
| Player swaps granted skills between hotbar slots | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — swapSkillSlots and assignSkill rebind granted skills cleanly across slots 0..3 |
| Unequipping a granting item removes the skill and cancels active channeling | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — unequipping a granting item removes its skill and cancels active channeling immediately |
| Socketing a lens or cue module grants its skill through the host item | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — socketing a lens or cue module grants its skill through the host Rig Frame |
| Skill cast spends energy, advances phases, and emits skill events | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — enforces energy cost, advances windup/active/recovery phases, and emits skillCast, skillHit, and skillReady |
| Multi-charge skill casts sequentially and recharges deterministically | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — multi-charge skill spends charges across consecutive casts and recharges deterministically |
| Dodge cancels a dodge-cancelable skill and runs remain deterministic | `tests/unit/sim/skills.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — dodge cancels dodge-cancelable skills in recovery, blocks non-cancelable skills, and runs stay deterministic |
| HUD skill bar shows radial cooldown, charge badge, energy-dim, and granting tooltip | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
