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
