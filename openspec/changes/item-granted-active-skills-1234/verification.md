# Verification Traceability: item-granted-active-skills-1234

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.9):
- Unit suite: `skills` and `inputSkills` (fixed-step skill phases, charges, cooldowns, equip/unequip/socket/swap, dodge-cancel, determinism)
- Browser suite: `skillBar` (HUD `1`–`4` radial cooldown sweep, charge badges, energy-dim state, granting-item tooltip, clickable slots, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Keyboard, HUD click, and gamepad chord map to skill1..skill4 actions | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
| Equipping an item auto-assigns its granted skill to the first free slot | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
| Player swaps granted skills between hotbar slots | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
| Unequipping a granting item removes the skill and cancels active channeling | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
| Socketing a lens or cue module grants its skill through the host item | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
| Skill cast spends energy, advances phases, and emits skill events | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
| Multi-charge skill casts sequentially and recharges deterministically | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
| Dodge cancels a dodge-cancelable skill and runs remain deterministic | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
| HUD skill bar shows radial cooldown, charge badge, energy-dim, and granting tooltip | Planned check in `tests/unit/sim/grantedSkillsLive.test.ts` | Collex-lmux | Pending implementation |
