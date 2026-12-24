# outpost-station-access Specification

## Purpose

Which shops and benches each Outpost offers and what opens them.

## Requirements

### Requirement: Reachable services
Players SHALL be able to buy, restock, craft and calibrate at unlocked stations in III, IV and V. Panels SHALL display catalog prices and refusal reasons. A refusal SHALL leave inventory, stock and standing unchanged.

#### Scenario: Gallery optics
- **WHEN** a player at III tunes a compatible optic, inserts it into a Tier 5 or 6 frame and extracts it in successive steps
- **THEN** the optic returns to the bag exactly once and only successful actions consume their listed costs

#### Scenario: Shared command coverage
- **WHEN** browser tests click each service at II through V and step once per command
- **THEN** each sends the intended command and IV retains one standard Alloy calibration through +15 with standing only on success

#### Scenario: Paradox forge
- **WHEN** a player with all other requirements met tries the forge at zero Friction and then earns positive Friction through play
- **THEN** the first attempt explains how to unlock it without spending anything and the next can produce a Tier 6 item subject to resale limits
