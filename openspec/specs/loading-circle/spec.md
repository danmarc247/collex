# loading-circle Specification

## Purpose

Show progress through travel and loading with a single responsive circular display.

## Requirements

### Requirement: One circle for every wait
Before the title the game SHALL show the original orbital dial. Travel SHALL use the same full-screen frame, wordmark, telemetry and footer percentage with alternating orbital glitches and distinct animated line paths on consecutive trips. Both screens SHALL use randomized fictional system messages. Travel keeps the destination visible.

#### Scenario: Glitches take turns
- **WHEN** the circle is shown for longer than one glitch
- **THEN** another variant takes over, never the same one twice in a row

#### Scenario: Calm circle
- **WHEN** *Reduce flashing* is on
- **THEN** the frame, the percentage and the turning lines are drawn, and nothing is torn or flickers

#### Scenario: Consistent travel
- **WHEN** a character starts and then travels to another place
- **THEN** both waits display the pre-menu frame and destination, with different orbital paths and no separate central countdown

### Requirement: The circle never stands still
The circle SHALL be drawn outside the page's own thread where the browser allows it, so that it moves on while the page builds and compiles.

#### Scenario: The page stands still
- **WHEN** the page is blocked for more than a second
- **THEN** the worker continues to paint the ring and the visible travel digits catch up after the block

### Requirement: Honest, even progress
The number SHALL follow the steps of the work, each with the share of time it took at the last load on the device. It SHALL never go back, never leap, and never pass the end of a step that is not done. Downloads SHALL be counted.

#### Scenario: No jumps
- **WHEN** the steps take a quarter of, exactly, or three times their usual time
- **THEN** the number passes every tenth between 10 and 100 and moves at most 3 per frame

#### Scenario: Work takes longer
- **WHEN** a step takes far longer than usual
- **THEN** the number keeps moving more and more slowly and does not reach the next step

### Requirement: The circle opens onto the place
At 100 the game SHALL hold the completed travel picture before the camera begins its turn. The picture SHALL fade into zones and open from the centre into hubs. Reduced motion skips the reveal.

#### Scenario: Arrival
- **WHEN** a place is ready
- **THEN** the number reaches 100 visibly before the camera turns in

#### Scenario: HUD painted under cover and released on opening
- **WHEN** the finished level settles
- **THEN** the HUD receives a covered paint without input and follows the camera fade when the cover opens

### Requirement: Continuous worker animation until reveal completes
When `holdAtFull` is enabled for travel transitions, the loading worker SHALL emit `'full'` exactly once and keep painting the orbital animation continuously at target cadence until explicitly stopped, while recovering cleanly from worker errors without stalling on the full-wait timeout.

#### Scenario: Travel circle keeps animating at 100
- **WHEN** `runCircle` runs with `holdAtFull: true` and reaches `progress.full`
- **THEN** it posts `'full'` once and continues calling `painter.draw` on subsequent ticks until `{ type: 'stop' }` is received
