## ADDED Requirements

### Requirement: Story line audio cues and ambience moods
When a spoken story line carries an `#sfx:<name>` tag, the game SHALL play the corresponding synthesized diegetic sound cue once when that line is presented. When a spoken line carries `#mood:<hush|hold|void>`, the audio engine SHALL duck ambience (`hush` gentler, `hold` lower, `void` silent with fixture hums muted) while that mood is active and restore normal ambience when the conversation closes or the bark expires.

#### Scenario: Story sfx tag resolves and plays
- **WHEN** a story line carries `#sfx:stamp` or any `#sfx:` tag authored in `story/*.ink`
- **THEN** the tag maps to a valid synthesized sound definition in `SOUNDS` and plays when presented

#### Scenario: Story mood ducks ambience
- **WHEN** `AudioMix.storyMood` is `'hush'`, `'hold'`, or `'void'`
- **THEN** ambient layer gains are strictly ordered `normal > hush > hold > void === 0`
