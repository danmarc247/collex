# dialogue Specification

## Purpose

Give every speaking character a recognizable synthesized voice that follows the conversation text as it is revealed.

## Requirements

### Requirement: Synthesized conversation voices
The conversation SHALL play short synthesized gibberish during character text reveal in place of typing clicks, with one distinct voice per identity across hubs.

#### Scenario: Returning operator
- **WHEN** a character speaks under a job tag and a name in different outposts
- **THEN** both use the same voice and other characters have distinct styles

#### Scenario: Unknown speaker
- **WHEN** a story line or a bark names a speaker that has no name and voice of its own
- **THEN** a test fails, and the running game reports the speaker as an error once instead of using a stand-in voice unnoticed

#### Scenario: Page playback
- **WHEN** the cursor moves between speakers and stage directions
- **THEN** only the active speaker sounds and stage directions are unvoiced

#### Scenario: Reveal ends
- **WHEN** typing completes, is skipped, cancelled or disabled by reduced motion
- **THEN** no syllables continue or queue up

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
