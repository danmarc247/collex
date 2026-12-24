## ADDED Requirements

### Requirement: Chip for lost armor
While an enemy effect lowers the hero's armor, the HUD MUST show a chip beside the ailment chips with a sign, the word ARMOR, the share lost and the seconds left. It MUST NOT blink or move. The loss and its chip MUST end when the time is up, on death and when the hero enters another place. The character sheet SHALL keep showing the full armor of the build.

#### Scenario: Slam of the Slag Brute
- **WHEN** a slam has lowered the armor and 144 steps are left
- **THEN** the chip reads ARMOR −35% 2.4s, and it is gone once no step is left

#### Scenario: Death and another place
- **WHEN** the hero dies or enters another Zone or an Outpost while armor is lowered
- **THEN** hits meet the full armor again and the chip is gone at once

#### Scenario: Armor chip in every window
- **WHEN** burn, poison, shock and lost armor show together at 640 x 360, 1280 x 720, 1440 x 900, 1920 x 1080 and 3840 x 2160, and at text sizes 0.85 to 1.3
- **THEN** every chip is readable in full, inside the window and without covering another chip or the dock

#### Scenario: Sheet during a slam
- **WHEN** the character sheet is open while armor is lowered
- **THEN** it shows the same armor as before the slam
