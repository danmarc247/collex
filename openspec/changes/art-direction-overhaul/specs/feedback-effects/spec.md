## MODIFIED Requirements

### Requirement: Hit squash
A non-lethal hit on an enemy that has no reactions of its own SHALL squash and stretch its root scale (amplitude 0.11 over 150 ms, or 0.18 over 220 ms on a crit, ease outExpo). A minor enemy that reacts with its joints, or as a floating body, SHALL keep its size when hit. A killing hit SHALL NOT start a squash.

#### Scenario: Killing blow
- **WHEN** a hit has killed true
- **THEN** no squash starts and no flinch starts

#### Scenario: Normal hit
- **WHEN** a non-crit hit lands on a living enemy without reactions
- **THEN** x and z scale 1.11 times base and y 0.90 times base ease back over 150 ms

#### Scenario: A reacting enemy keeps its size
- **WHEN** a hit lands on a minor enemy that has reactions
- **THEN** its scale stays at its base and its joints take the blow
