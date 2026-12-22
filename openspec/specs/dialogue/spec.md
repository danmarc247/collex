# dialogue Specification

## Purpose

Give every speaking character a recognizable synthesized voice that follows the conversation text as it is revealed.

## Requirements

### Requirement: Synthesized conversation voices
The conversation SHALL play short synthesized gibberish during character text reveal in place of typing clicks, with one distinct voice per identity across hubs.

#### Scenario: Returning operator
- **WHEN** a character speaks under a job tag and a name in different outposts
- **THEN** both use the same voice and other characters have distinct styles

#### Scenario: Page playback
- **WHEN** the cursor moves between speakers and stage directions
- **THEN** only the active speaker sounds and stage directions are unvoiced

#### Scenario: Reveal ends
- **WHEN** typing completes, is skipped, cancelled or disabled by reduced motion
- **THEN** no syllables continue or queue up
