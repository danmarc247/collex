# Spec Delta: hud-widgets (UI polish pass)

## ADDED Requirements

### Requirement: Status chips show only relevant states
The HUD SHALL draw an ailment, passive or zone chip only while its state is relevant, and SHALL draw an unlocked passive that is neither active nor cooling down without a box.

#### Scenario: Nothing to report
- **WHEN** no ailment, passive or zone hazard is present
- **THEN** no status chip takes any space

#### Scenario: Quiet passive
- **WHEN** a passive is unlocked but idle and another passive is active
- **THEN** the idle chip has a transparent border and the active chip has an accent border

### Requirement: HUD regions do not overlap
During play the currencies, place name, clearance panel, boss panel, prologue banner, minimap, status chips, subtitles and action dock SHALL NOT overlap each other or leave the viewport at 1280x720, 1920x1080 and 640x360.

#### Scenario: Busy combat
- **WHEN** ailments, passives, a kill streak, subtitles, a prompt and floor status are shown together
- **THEN** no two of these regions overlap and each lies inside the viewport

#### Scenario: Boss encounter
- **WHEN** the boss panel is shown
- **THEN** it sits below the place name without covering it

### Requirement: Compact clearance panel
The clearance panel SHALL take no space for badges that are not shown and SHALL be at most 56 px high when it shows only the clearance bar.

#### Scenario: Plain clearance
- **WHEN** only the clearance percentage and remaining count are shown
- **THEN** the panel is at most 56 px high

### Requirement: Button sizes and focus
Small buttons SHALL be visibly smaller than normal buttons, and keyboard focus SHALL be shown by an outline without the filled hover style.

#### Scenario: Small button
- **WHEN** a normal and a small button are rendered
- **THEN** the small button is lower and has less padding

#### Scenario: Focused button
- **WHEN** a button has keyboard focus and is not hovered
- **THEN** it shows an outline and keeps its resting background

### Requirement: Title screen controls are reachable
The title screen SHALL keep the start, deploy and settings buttons reachable and its content uncut at 1280x720 and 640x360, with text of at least 12 px, and SHALL NOT blur the live canvas behind it.

#### Scenario: Short window
- **WHEN** the title screen is open at 640x360
- **THEN** the start, deploy and settings buttons can each be scrolled fully into view

#### Scenario: Standard window
- **WHEN** the title screen is open at 1280x720
- **THEN** all content fits without scrolling

### Requirement: Station panels keep subtitles readable
While a station panel is open the HUD SHALL hide the minimap column behind it and SHALL place subtitles beside the panel.

#### Scenario: Vendor speaks
- **WHEN** a station panel is open and a subtitle is shown at 1280x720
- **THEN** the subtitle does not overlap the panel

### Requirement: Subtitles do not cover dialogue
While a conversation is open the HUD SHALL place subtitles above the dialogue panel, or hide them where the window has no room for both.

#### Scenario: Conversation with subtitles
- **WHEN** a conversation with several lines is open while subtitles are shown at 1280x720, 1920x1080 or 640x360
- **THEN** no subtitle overlaps the dialogue panel and the top of the panel, with its close button, stays on screen

### Requirement: Menu backdrop leaves the dock alone
While a menu is open the HUD SHALL dim the world behind it and SHALL NOT dim the action dock.

#### Scenario: Menu open
- **WHEN** the inventory is open
- **THEN** the backdrop is drawn and the action dock is painted above it
