## MODIFIED Requirements

### Requirement: Death screen content
The death screen SHALL show, above the run counters, the killing blow as one sentence, the three largest sources of the history with amount and share of maximum health, and one hint chosen by kind, or by source where the rule for the kind does not help. Every hint SHALL be true for the damage it is shown for. All of it SHALL be readable text that a screen reader announces when the dialog opens.

#### Scenario: Recap visible
- **WHEN** the player dies to a slam of 84 at 210 maximum health
- **THEN** the screen names the enemy, shows 84 and 40 %, and hints that a dodge avoids it

#### Scenario: Single source
- **WHEN** only one source did damage
- **THEN** one row is shown and no empty rows

#### Scenario: Hints are true
- **WHEN** a hint is shown for a kind or a source of damage
- **THEN** following it in the simulation avoids or ends that damage as the hint says

#### Scenario: Way on in a small window
- **WHEN** the death screen opens in a window of 640 by 360
- **THEN** the redeploy button is fully visible without scrolling and only the text above it scrolls

#### Scenario: Best depth
- **WHEN** the player dies in any scene
- **THEN** the screen shows no best depth, because no floors are counted

#### Scenario: Die and redeploy
- **WHEN** the player dies in the game and presses the redeploy button
- **THEN** the screen has named the cause and the game goes on alive
