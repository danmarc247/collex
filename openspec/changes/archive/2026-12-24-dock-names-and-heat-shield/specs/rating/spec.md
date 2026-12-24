## MODIFIED Requirements

### Requirement: Meter display
The HUD SHALL show Compliance growing leftward and Friction growing rightward from the middle of two thin opposed meters, each as a whole percent from 0 to 100. They SHALL form the thin line under the dock, without written numbers; pointing at a meter SHALL show its name and value, and both SHALL be its accessible name and value. Side and direction tell them apart, so colour is never the only cue. Gains SHALL appear as floating numbers with the compliance or friction style.

#### Scenario: Meter values
- **WHEN** the store holds Compliance 37.6 and Friction 8
- **THEN** the meters read 38 and 8

#### Scenario: Float on gain
- **WHEN** a compliance event with delta 2 is emitted
- **THEN** a floating text with the compliance style appears

#### Scenario: Float on friction
- **WHEN** a friction event with delta 8 is emitted
- **THEN** a floating text with the friction style appears

#### Scenario: Text equals fill
- **WHEN** a meter fills to 64 percent
- **THEN** the value shown when pointing at it reads 64
