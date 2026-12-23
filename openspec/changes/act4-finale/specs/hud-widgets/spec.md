## ADDED Requirements

### Requirement: Setting of a talk
The conversation panel SHALL show every line of a talk, at most four per page, with a Continue button that turns the page and closes a talk without choices. The title SHALL name the speaker. A name SHALL stand in front of a line only on a page with more than one speaker, and there only where the speaker changes. Narration SHALL carry no name and SHALL have its own style, also when it stands inside a spoken line.

#### Scenario: One speaker on the page
- **WHEN** all spoken lines of a page belong to Anselm Tern
- **THEN** the title names Anselm Tern and no line carries the name

#### Scenario: The speaker changes
- **WHEN** a page holds a line of K-04, two lines of Anselm Tern with narration between them, and another line of K-04
- **THEN** the first line, the first line of Anselm Tern and the last line carry a name, the others do not

#### Scenario: Narration inside a spoken line
- **WHEN** the line "Somebody sealed this interlock a long time ago, he says softly. All I have to do is leave it untouched." is shown
- **THEN** "he says softly." has the style of narration, and no letter of the line is changed

### Requirement: One story line during a fight
While an awake enemy is within 18 m of the player, or a boss still stands, at most one subtitle row SHALL show, directly above the action bar and outside the middle of the screen. The other lines SHALL wait in the order they came.

#### Scenario: One line during a fight
- **WHEN** four barks arrive while an enemy fights the player, at 1280x720 or 1100x620
- **THEN** one row is shown, less than 24 px above the action bar and in the lowest 30 percent of the window

#### Scenario: The fight pauses
- **WHEN** lines wait and no enemy is awake near the player any more
- **THEN** the waiting lines appear, in order, and at 1100x620 and 1280x720 no row reaches the player's figure

#### Scenario: A fight begins
- **WHEN** a fight begins while several rows show
- **THEN** the first one stays, and those that could not be read yet show again later

## MODIFIED Requirements

### Requirement: Barks
A bark event SHALL show "speaker" and "line" in a stack above the hotbar when the Subtitles setting is on. Each row SHALL last 6 s, or 3.5 s when further lines wait, and outside a fight at most 2 rows SHALL show, 1 in a low window, so that the stack ends below the player's figure and leaves the floor around it in view. No line SHALL be dropped.

#### Scenario: Five barks
- **WHEN** five barks arrive within 2 s outside a fight at 1920x1080
- **THEN** the first 2 rows are shown, and the next 2 take their places after 3.5 s

#### Scenario: Subtitles off
- **WHEN** the setting is off and a bark arrives
- **THEN** no row is created and the stack is hidden

### Requirement: Subtitles do not cover dialogue
While a conversation panel is open the HUD SHALL show no subtitle. A line that the panel shows SHALL NOT show again as a subtitle; other waiting lines SHALL go on after the panel closes.

#### Scenario: Conversation with subtitles
- **WHEN** a conversation with several lines opens while subtitles are shown at 1280x720, 1920x1080 or 640x360
- **THEN** no subtitle is shown and the top of the panel, with its close button, stays on screen

#### Scenario: Told once
- **WHEN** the panel shows one of two waiting lines and is closed
- **THEN** only the other line shows as a subtitle
