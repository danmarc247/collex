## MODIFIED Requirements

### Requirement: Controls hint strip
A strip along the bottom edge SHALL list ten hints, by default "LMB move / attack", "RMB or Shift+LMB attack", "WASD move", "Space dodge", "F interact", "Q stim", "I inventory", "Z/X or MMB rotate", "Wheel zoom" and "Esc pause", with the keys bound now. It SHALL be hidden from screen readers, SHALL disappear after the first movement or the first open panel, and SHALL be hidden when the window is 600 px high or less.

#### Scenario: Normal window
- **WHEN** the window is 900 px high during play
- **THEN** all ten hints show

#### Scenario: Short window
- **WHEN** the window is 560 px high
- **THEN** the strip is not displayed

#### Scenario: Rebound key
- **WHEN** `interact` is bound to `KeyG`
- **THEN** the strip says "G interact"
