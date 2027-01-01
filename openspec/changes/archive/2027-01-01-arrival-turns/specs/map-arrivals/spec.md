## MODIFIED Requirements

### Requirement: Map arrivals
Live travel SHALL reveal the destination with an eased camera move around the player and a fading orbital glitch.

#### Scenario: Opening
- **WHEN** Zone 0 opens
- **THEN** the camera makes two full turns in five seconds and settles at gameplay zoom

#### Scenario: Travel
- **WHEN** a map finishes loading
- **THEN** the camera turns by 90 degrees in a Zone and by 45 degrees in an Outpost, starting further out and looking down more steeply, and a varied glitch accompanies it

#### Scenario: Stall after loading
- **WHEN** a frame takes several seconds during an arrival
- **THEN** the move goes on from where it was and is still seen

#### Scenario: Motion preferences
- **WHEN** reduced motion or test mode is active
- **THEN** arrivals snap into position without a sweep or glitch
