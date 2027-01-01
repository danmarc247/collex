## MODIFIED Requirements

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
