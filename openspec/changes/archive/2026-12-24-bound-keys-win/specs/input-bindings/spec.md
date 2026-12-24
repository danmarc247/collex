## ADDED Requirements

### Requirement: A bound key belongs to its action

A key that the player has bound to an action SHALL trigger only that action, not the HUD panel or outpost service on the same key (see HUD keys). The key list on the pause screen SHALL show the key at that action and SHALL leave out a panel without a key.

#### Scenario: HUD key bound to an action

- **WHEN** `attack` is bound to `KeyK` and K is pressed during play
- **THEN** the attack action is pressed, the skill loadout stays closed, and the key list on the pause screen shows K at the attack and no longer at the skill loadout

#### Scenario: Outpost key bound to an action

- **WHEN** `stim` is bound to `KeyP` and P is pressed in an outpost
- **THEN** the Proving Bay does not change its mode
