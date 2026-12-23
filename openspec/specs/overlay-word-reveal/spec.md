# overlay-word-reveal Specification

## Purpose

Text in overlays appears word by word with a soft tone, and at once for players who want less motion.

## Requirements

### Requirement: Words appear one after another
The loading title, the place name, story lines, notifications, the tutorial task, the boss alert and the notice of an open exit SHALL reveal their words in reading order, faster than a conversation types the same text and within 0.9 seconds. Size and line breaks of the text SHALL stay the same throughout.

#### Scenario: Entering a Zone
- **WHEN** a story line appears after entering a Zone
- **THEN** its words appear one after another while its box keeps its size

#### Scenario: Quicker than a conversation
- **WHEN** the same sentence is shown as an overlay text and as a line of a conversation
- **THEN** the overlay text is complete sooner

#### Scenario: Several texts at once
- **WHEN** a second text appears while the first is still being revealed
- **THEN** the second begins after the first, at most 1.2 seconds later

### Requirement: Soft tone per word
Each revealed word SHALL play one short, low tone, louder than the typing tick of a terminal and less than half as loud as a menu click.

#### Scenario: One tone per word
- **WHEN** a text of ten words is revealed
- **THEN** no more than ten tones play, and none after the text is gone

### Requirement: Only what can be seen
A text SHALL wait while the loading screen or the arrival flight hides it, and a story line SHALL not use up its time meanwhile.

#### Scenario: Hidden HUD
- **WHEN** a text is set while the HUD is hidden
- **THEN** no tone plays until the HUD is visible, and then the text is revealed from its first word

### Requirement: Reduced motion
With reduced motion the whole text SHALL be there at once, without tones.

#### Scenario: Reduced motion on
- **WHEN** reduced motion is on and a text appears
- **THEN** all words are visible at once and no tone plays
