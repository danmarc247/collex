## MODIFIED Requirements

### Requirement: Gritty Industrial HUD Ailment Counters
The HUD SHALL show only active afflictions, with their name, distinct shape, stack count and countdown at accessible contrast. Buildup and post-effect immunity alone SHALL take no space.

#### Scenario: Affliction onset and recovery
- **WHEN** an affliction starts and later clears
- **THEN** it glows briefly once, then fades on recovery, with immediate changes under reduced motion

#### Scenario: HUD displays active ailment chip and clears on expiry
- **GIVEN** the player has active `burn` (`stacks: 2`)
- **WHEN** HUD state syncs after `step()`
- **THEN** the HUD store exposes an active `burn` entry with `stacks: 2` and `remainingSteps > 0` for the countdown bar
- **AND** after `burn` expires or is cleansed, the store resets the stack count and timer to zero and the chip is hidden even during immunity
