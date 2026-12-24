## Why

Players need to see the actual price of a death and hear escalation without repeated cues crowding out combat.

## What Changes

Show a paid death's exact Scrip loss. Play existing escalation and boss cues on transitions, limiting ordinary escalation to once per 20 seconds.

## Capabilities

### New Capabilities

- `tension-audio` describes when to play the existing cues.

### Modified Capabilities

- `death-recap` extends the pending death-recap change with the recorded loss.

## Impact

Trial commits 77003bf8 and ec0ff1fa affect the death HUD and audio playback. No balance, asset or save format changes.
