## ADDED Requirements

### Requirement: Large-radius Ring-2 collision, doorway-safe boss routing, and obstacle-aware spawns
`resolve()` and `circleFree()` SHALL test Ring-2 hex neighbors whenever body radius exceeds `HEX_R` so `1.1 m` bosses never clip into diagonal walls or pillars. Bosses (`understudy`) SHALL not fall through to the narrow-corridor flow field when `bossDirection()` has reached the closest wide cell. Enemy direct-seek, flank, rally, and corridor patrols SHALL verify `isLineClear`, projectiles and enemy strikes SHALL respect wall `lineOfSight`, boss summons and loot drops SHALL stay on unobstructed walkable cells, and level generation SHALL reject unpassable `0.62 m` prop pinches.

#### Scenario: Large-radius boss resolves diagonal Ring-2 hex walls without clipping
- **GIVEN** an `understudy` boss (`r = 1.1 m`) positioned near a diagonal Ring-2 wall hex
- **WHEN** `circleFree()` and `resolve()` evaluate the boss position
- **THEN** Ring-2 overlap is detected and resolved outside the wall

#### Scenario: Boss routing never jams into a 1-cell corridor when wide path terminates
- **GIVEN** an `understudy` boss chasing a player standing inside a 1-cell corridor
- **WHEN** `bossDirection()` reaches the closest wide cell and returns `false`
- **THEN** `tactics` does not fall through to the narrow flow field and does not wedge the boss into the 1-cell doorway

#### Scenario: Boss summons, loot drops, and projectiles respect solid walls
- **GIVEN** an enemy or boss near a thin solid wall
- **WHEN** `summonAround`, `spawnDrops`, or a wall-skimming projectile executes
- **THEN** summons and drops stay on clear walkable cells on the origin side and projectiles do not hit targets behind solid walls
