## ADDED Requirements

### Requirement: Continuous worker animation until reveal completes
When `holdAtFull` is enabled for travel transitions, the loading worker SHALL emit `'full'` exactly once and keep painting the orbital animation continuously at target cadence until explicitly stopped, while recovering cleanly from worker errors without stalling on the full-wait timeout.

#### Scenario: Travel circle keeps animating at 100
- **WHEN** `runCircle` runs with `holdAtFull: true` and reaches `progress.full`
- **THEN** it posts `'full'` once and continues calling `painter.draw` on subsequent ticks until `{ type: 'stop' }` is received
