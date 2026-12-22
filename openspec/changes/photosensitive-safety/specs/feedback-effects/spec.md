## MODIFIED Requirements

### Requirement: Reduced motion
With reduced motion on, the loop SHALL add no shake and no hit-stop. Flash (capped at 0.15) and pulse SHALL still apply, within the limits of `photosensitive-safety`, unless *Reduce flashing* is on; then they SHALL not apply. In test mode (`?test=1`) the motion helpers SHALL behave as reduced motion.

#### Scenario: Setting on
- **WHEN** reduced motion is on, *Reduce flashing* is off and an explosion arrives
- **THEN** shake and hit-stop stay 0 and flash rises to 0.15

#### Scenario: Reduce flashing on
- **WHEN** *Reduce flashing* is on and an explosion arrives
- **THEN** flash and pulse stay 0

#### Scenario: Test mode
- **WHEN** the page boots with `?test=1`
- **THEN** a hit squash is skipped and the enemy rests at its base scale
