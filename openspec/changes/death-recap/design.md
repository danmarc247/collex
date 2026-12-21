# Design: Death recap

Skills: `game-systems`, `ui-input-accessibility`, `test-strategy`.

## Decision: record in the simulation

The HUD could collect `hit` events, but ailment ticks do not emit them today and events carry no source name. The simulation knows both. A ring buffer of 32 entries costs nothing per step.

## Decision: a hint per kind, not per enemy

Four strings are easy to keep true. Hints per enemy would need upkeep with every roster change.
