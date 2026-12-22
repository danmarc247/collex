## MODIFIED Requirements

### Requirement: Collapse audio
The Collapse SHALL play its own audio context: a 28 Hz sawtooth rumble (low-passed at 65 Hz) and a sine sweep from 180 Hz to 14,200 Hz following freq = 180 x (14200/180)^(p squared), at master gain 0.08 plus 0.32 p, where p is progress; at 85 percent of the snap it SHALL be muted hard and closed, and game audio SHALL be paused from the Collapse start until the prompt, where only the owner's `refused` loop may play.

#### Scenario: Halfway
- **WHEN** progress p is 0.5
- **THEN** the master gain target is 0.24 and the sweep is at about 180 x 78.9^0.25 = 536 Hz

#### Scenario: Snap
- **WHEN** the snap passes 85 percent
- **THEN** both oscillators stop and the context closes
