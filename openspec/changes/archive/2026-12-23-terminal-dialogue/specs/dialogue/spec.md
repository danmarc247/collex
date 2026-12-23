## ADDED Requirements
### Requirement: Terminal conversations
The shared conversation panel SHALL reveal page text in reading order with a blinking cursor and subtle UI sound.

#### Scenario: Reveal
- **WHEN** a new page opens
- **THEN** text types quickly with quiet synthesized syllables for voiced lines, and playback stops at completion or dismissal

#### Scenario: Skip
- **WHEN** the player presses Skip
- **THEN** the complete current page appears silently without advancing or answering

#### Scenario: Reduced motion
- **WHEN** reduced motion is enabled
- **THEN** the full page appears immediately without typing sounds or blinking
