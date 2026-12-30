## MODIFIED Requirements

### Requirement: Order of the closing systems
After pickups, every `step()` SHALL run the remaining systems in this order: survival passives, stims, player ailments, rating timers, nearest station, Sector progress, interact, proving bay, chassis trial, prologue, bounties, Sector I record.

#### Scenario: Kill shows in the same step
- **WHEN** a swing kills a Proxy Frame in step N
- **THEN** the event list of step N holds a death event and a compliance event and the run's kill counter is already one higher

#### Scenario: A trial sees the whole step
- **WHEN** the hero hits the target in the step in which a chassis trial waits for that hit
- **THEN** the trial counts it in the same step
