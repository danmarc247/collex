## MODIFIED Requirements

### Requirement: Sandbox commands
After character selection the sandbox tab SHALL queue simulation commands for enemies, items, currencies, vitals, meters, events and scene deployment. Summon counts SHALL be limited to 1 to 30 and spawn on walkable ground 3.2 to 6.7 m (packs over 5: 3.5 to 10 m) around the player.

#### Scenario: Command list
- **WHEN** the sandbox tab is read
- **THEN** it offers: summon one stand-in, runner, enforcer, heretic or drone, an elite enforcer, an understudy boss; packs of 5 stand-ins, 15 runners, 10 drones, 3 elite heretics; clear all enemies; drop an item of each tier 1 to 6; equip a tier 4 weapon of each class (halberd, baton, shotgun, rifle, proptool); grant 500 Scrip, 50 Tape or 20 Redactions; add one character level; full heal with maximum stims; compliance +35, friction +35, reset meters; paint burst of 16; open the exit; deploy to tenement or foundry

#### Scenario: Swarm
- **WHEN** SWARM x15 is pressed
- **THEN** 15 awake runners spawn on walkable cells around the player and the log reads "Summoned 15x RUNNER"

#### Scenario: Item tier
- **WHEN** DROP T6 is pressed
- **THEN** a tier 6 item drops and the log names it

#### Scenario: Meters clamp
- **WHEN** compliance +35 is pressed at compliance 80
- **THEN** compliance is 100

#### Scenario: Grant multiple levels
- **WHEN** a level 1 character with 31 XP receives three sandbox levels
- **THEN** each level grants the current XP threshold, leaving the character at level 4 with 31 XP. Further requests stop at level 30

#### Scenario: Deploy from the title
- **WHEN** a deploy button is pressed on the title screen
- **THEN** the title stays open, the log asks the player to select a character and no deployment is queued
