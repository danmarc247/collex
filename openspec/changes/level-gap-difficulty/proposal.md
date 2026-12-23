## Why

An enemy far above the character is hardly harder than one of the same level: the character still deals 72 %
of its damage, and the enemy hits no harder than its own numbers. A character can walk into Zones far ahead
of its level. The owner wants a Zone five levels ahead to be out of reach unless the player dodges and chips
away endlessly.

## What Changes

- From **3 levels above** the character on, every further level makes an enemy much harder to hurt and makes
  its hits much stronger. Up to 2 levels above, fights stay as they are.
- Zone bosses and floor guards stand 3 levels above their Zone by design, so their gap counts from the level
  of their Zone. The finale (level 33 boss, level 30 cap) stays as it is.
- The same rule covers all hits whose attacker has a level, and all damage of the character.
- Hits that only the gap makes heavy warn for at least 30 steps, like other heavy hits (owner, 23 Dec 2026).
- Kills far above pay less XP, so that a character does not level up inside such a Zone until the gap is gone.
- Playthrough tests: the templates at 1, 5, 10, 15 and 20 of every class do **not** finish the first Zone that is
  at least 5 levels above them, and all 21 still finish the Zone of their own level.

## Capabilities

### New Capabilities

- `level-gap`: how a level difference changes damage dealt and taken, warnings and XP.

## Impact

- `src/sim/systems/enemyLevelScaling.ts`, `combat/enemyDamage.ts`, `combat/playerDamage.ts`
- `tests/unit/playthrough/templates/`, `tests/unit/sim/enemyLevelScaling.test.ts`
- Balance: the owner judges it in Debug → REVIEW `level-gap`
