# Design: Attack lock and early dodge

Skills: `game-feel`, `game-systems`, `ui-input-accessibility`.

## Decision: cancel the wind-up instead of a longer memory

- **Raise the memory from 8 to 30 steps.** The dodge would run, but up to half a second after the press. That still feels ignored.
- **Cancel the wind-up (chosen).** The dodge answers within one step. The cost is the lost swing, which is a fair trade the player chose.

## Decision: the lock lives in the game layer

The simulation takes an aim point and an attack flag. The lock picks the aim point, so replays and determinism are not touched. It reads positions only.

## Keys

`camRight` moves from C to X, because C opens the character sheet. Tab opens the debug console only in dev builds and no longer appears as an inventory key. `gameplay-rulebook` (*Default input bindings*, *Dodge invulnerability, cooldown and cancel*) has to follow; its owner is the tutorial session.
