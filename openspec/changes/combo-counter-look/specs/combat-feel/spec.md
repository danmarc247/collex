## MODIFIED Requirements

### Requirement: Action Combat announcements
Collex SHALL show one count and title for a run of at least three kills, at least three broken props within a chain, or a lethal environmental hit. The remaining time SHALL follow simulation steps. These announcements SHALL confer no new rewards, bonuses or changes to combat. With combat text off, only the bare number of a kill run SHALL show.

#### Scenario: Growing streak
- **WHEN** a player reaches a kill milestone and keeps killing
- **THEN** the count grows and the meter follows the existing streak window

#### Scenario: Wreckage
- **WHEN** a player breaks three objects no more than two seconds apart
- **THEN** a wreckage count appears without a speed or resource bonus

#### Scenario: Backfire
- **WHEN** a barrel or a floor hazard deals a killing blow
- **THEN** the environmental kill takes priority without counting nonlethal hits

#### Scenario: Quiet and bounded
- **WHEN** motion or flashing is reduced
- **THEN** one static, noninteractive announcement shows and clears on expiry or travel

#### Scenario: Combat text off
- **WHEN** combat text is off and a kill run reaches 12
- **THEN** the number shows without title and without movement, and broken objects show nothing

## ADDED Requirements

### Requirement: Look of the kill counter
The counter SHALL be a sharp numeral on a black field with a torn right edge. Rows of light beside the number SHALL slide back into it in step with the remaining time. The number SHALL grow in size, weight and rows at 10, 25, 50 and 100 from one baseline. It SHALL use interface colours only, and no slant, gradient letters or glow.

#### Scenario: Never cut off
- **WHEN** a count from 2 to 9999 shows at 1280x720, 1920x1080, 3840x2160 or in a window 900 px wide, with the largest text size
- **THEN** every digit is painted whole, and the drawing lies inside the window and its black field, also during a burst

#### Scenario: Beside every panel
- **WHEN** the boss panel, place, balances, map, loot list, story line and hints show with a count of 9999
- **THEN** the counter overlaps none of them

#### Scenario: Steps of growth
- **WHEN** the count reaches 10, 25, 50 and 100
- **THEN** each time the number is at least 12 % larger, heavier and has more rows, and its words keep their place

#### Scenario: The drawing is the clock
- **WHEN** half of the time is left
- **THEN** the lowest row of light has half its length

### Requirement: Bursts of the kill counter
When the count changes, bands of the number SHALL jump to the right and return within 0.3 s, at most every 0.42 s unless a new step is reached. Between bursts the number SHALL be whole. A kill SHALL read no style and add no element.

#### Scenario: Torn only while it changes
- **WHEN** twenty kills a second arrive
- **THEN** fewer than three bursts a second start and the number is whole after each

#### Scenario: Calm settings
- **WHEN** reduced motion or Reduce flashing is on
- **THEN** only the number changes, and a running burst ends at once

#### Scenario: Cheap hits
- **WHEN** fifty kills change the count within one step
- **THEN** no style is read, no element or text is added and no neighbour moves
