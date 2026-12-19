## 1. Maximum health
- [x] 1.1 Add `maxHpFor(level, retention)` and `PLAYER.levelHp`; use it in `grantXp` and `refreshStats`
- [x] 1.2 Equipping no longer heals; health is clamped to the new maximum

## 2. Save
- [x] 2.1 Save version 2 with `run.level` and `run.xp`; validate; migrate version 1
- [x] 2.2 Restore level, XP and XP needed in `createSim`

## 3. Tests
- [x] 3.1 `tests/unit/sim/levelPersistence.test.ts` covers every scenario
