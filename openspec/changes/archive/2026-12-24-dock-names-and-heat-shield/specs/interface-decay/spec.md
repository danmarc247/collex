## MODIFIED Requirements

### Requirement: Labels by decay
The HUD labels SHALL come from one function; the dock gives them on pointing and as accessible names. Decay below 0.35: INTEGRITY, STAMINA, RATING, ENTROPY. From 0.35 the same, but from 0.6 COHERENCE for health and SYNC for the rating. Above 0.8: CHASSIS COHERENCE, NEURAL LOAD, SYNC DRIFT, ENTROPY, and damage numbers get the prefix "Δ ". Values outside 0 to 1 and non-finite values SHALL be clamped to the range (NaN reads as 0).

#### Scenario: Clean interface
- **WHEN** decay is 0.2
- **THEN** the bars read INTEGRITY and STAMINA and the meters RATING and ENTROPY

#### Scenario: Mid decay
- **WHEN** decay is 0.65
- **THEN** health reads COHERENCE and the rating meter reads SYNC

#### Scenario: Leak
- **WHEN** decay is 0.85
- **THEN** health reads CHASSIS COHERENCE, energy NEURAL LOAD, the compliance meter SYNC DRIFT and a damage float reads "Δ " followed by the number

#### Scenario: Boundary
- **WHEN** decay is exactly 0.8
- **THEN** the mid labels apply, not the leak labels
