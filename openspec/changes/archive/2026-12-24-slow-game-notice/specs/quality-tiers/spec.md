## ADDED Requirements

### Requirement: Adaptive resolution on very slow computers
The adaptive resolution SHALL treat a frame over 250 ms as a stall unless it is at least the third frame over 100 ms in a row. From then on such a frame SHALL count as 250 ms. A hidden tab or a level rebuild SHALL start the count of long frames again.

#### Scenario: Always long frames
- **WHEN** every frame takes 300 ms, 900 ms or 4 s
- **THEN** the factor goes down to 0.6

#### Scenario: Around the limit
- **WHEN** frames of 200 ms and 300 ms take turns
- **THEN** the factor goes down to 0.6

#### Scenario: Two stalls in a row
- **WHEN** two long frames follow each other between seconds of play on budget
- **THEN** the factor stays 1
