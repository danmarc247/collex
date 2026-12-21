## ADDED Requirements

### Requirement: Readable subtitles
Subtitles SHALL show the speaker name that conversations show; stage directions SHALL show no speaker. While no station panel is open, the subtitle stack SHALL be at least 260 px wide, or as wide as the window less 24 px when that is smaller.

#### Scenario: Small window
- **WHEN** a line of ten words is spoken in windows 1024, 800, 600 and 360 px wide
- **THEN** the box is at least 260 px wide, stays inside the window and takes at most 4 lines

#### Scenario: Speaker names
- **WHEN** the Pale Sovereign speaks and a stage direction follows
- **THEN** the first line shows THE PALE SOVEREIGN and the second shows no speaker
