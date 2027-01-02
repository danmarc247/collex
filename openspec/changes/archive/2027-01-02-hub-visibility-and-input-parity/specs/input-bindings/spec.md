## ADDED Requirements

### Requirement: Keyboard-only aim isolation and camera zoom parity
Keyboard-only play (`WASD` and `J`/`U`) SHALL decouple aiming from a stationary mouse cursor resting over the canvas, root movement when `standGround` is held during attack, and support camera zoom via `[`/`]` keys and gamepad `L3` cycle. Side mouse buttons (`Mouse3`/`Mouse4`) bound to panels (including `guide`) SHALL work across the window to open and close overlays.

#### Scenario: Stationary mouse does not hijack keyboard-only aim
- **WHEN** the mouse cursor rests inside the canvas and the player moves with keyboard input and attacks with `J`
- **THEN** the aim follows the hero's facing direction until the mouse moves or clicks

#### Scenario: NPC operator click walks into talk range across all five hubs
- **WHEN** a player clicks a station operator from the operator side in any of the five outposts
- **THEN** the hero walks within conversational reach of the operator, `nearStation` resolves to that station, and `talkKey` only appears once within `PLAYER.stationRange` of the speaker
