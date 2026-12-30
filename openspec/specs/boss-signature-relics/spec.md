# boss-signature-relics Specification

## Purpose

Relics that only one Zone boss drops, their chance to drop and what they do.

## Requirements

### Requirement: Known source
Each zone boss of Sector I SHALL own exactly two signature relics, and no other source SHALL drop them. A kill SHALL drop one with a chance of 20 %, plus 10 percentage points for each earlier kill of that boss without one; a drop SHALL reset the bonus. Signature relics SHALL be tier 4 with the level of the boss, so none SHALL drop below character level 12. Earlier kills SHALL still raise the chance. Recursion SHALL turn a chance p into 2p / (1 + p).

#### Scenario: Chance rises
- **WHEN** a boss was killed 3 times without a signature relic
- **THEN** the chance of the fourth kill is 50 %

#### Scenario: Never more than nine
- **WHEN** a character of level 12 or higher kills a boss again and again on any seed
- **THEN** a signature relic drops by the ninth kill

#### Scenario: Below level 12
- **WHEN** a level 7 character beats a boss 10 times
- **THEN** no signature relic drops, and the first kill at level 12 drops one

#### Scenario: Only this boss
- **WHEN** 10,000 seeded drops from other sources are rolled
- **THEN** none is a signature relic

#### Scenario: Recursion contract
- **WHEN** a boss is killed for the first time under the Recursion contract by a level 27 character
- **THEN** the chance is one third instead of 20 %, the level limit stays, and the kill is recorded as usual

### Requirement: Behaviour, not only numbers
Each signature relic SHALL change what an attack, skill or dodge does in a way the simulation can show without comparing damage. Its text SHALL describe exactly that change.

#### Scenario: Every relic acts
- **WHEN** each signature relic is equipped and its trigger performed
- **THEN** an event or state appears that does not appear without the relic

#### Scenario: No empty promise
- **WHEN** the list of effect ids is compared with the ids combat and skills read
- **THEN** every id on an item has a reader

### Requirement: Relics of Sector I
The three bosses of Sector I SHALL own the relics listed in the reference below.

#### Scenario: Mirror Strike Hammer
- **WHEN** the third combo hit lands with enemies in front and behind
- **THEN** both are hit, the second one for half damage

#### Scenario: Quick Recharge Gloves
- **WHEN** a skill hits 3 enemies and later 4 enemies
- **THEN** only the second cast halves the remaining cooldown

#### Scenario: Emergency Shield Vest
- **WHEN** 30 % of maximum health is lost within 60 steps twice, 300 steps apart
- **THEN** projectiles are blocked for 90 steps after the first loss only

#### Scenario: Returning Shot Visor
- **WHEN** a shot of the weapon hits an enemy, ends at a wall and flies back
- **THEN** the enemy takes 70 % of the damage on each way, and the shot ends at the player

#### Scenario: A Returning Shot Visor from an older save
- **WHEN** a save holds a Returning Shot Visor from before this change
- **THEN** the item keeps its name, rolls and calibration and acts as described here

#### Reference: Relics of Sector I

| Boss | Relic | Slot | Effect |
|---|---|---|---|
| Rorschach Auditor | Mirror Strike Hammer | melee weapon | the third combo hit repeats once from the opposite side for half damage |
| Rorschach Auditor | Paint Shock Boots | boots | a dodge that crosses paint staggers normal enemies within 1 m of its path |
| Deck-05 Sovereign | Quick Recharge Gloves | gloves | a skill that hits 4 or more enemies gets back half its remaining cooldown |
| Deck-05 Sovereign | Returning Shot Visor | head | a shot of the weapon that ends turns once and flies back to the player; each way deals 70 % damage, and the way back never crits |
| Prussian Architect | Tripwire Rifle | rifle | a critical hit leaves a line from shooter to target for 120 steps; it staggers each normal enemy that crosses it once |
| Prussian Architect | Emergency Shield Vest | chest | losing 30 % of maximum health within 60 steps blocks projectiles for 90 steps, at most once in 600 steps |

### Requirement: Overview of drops
The world overview SHALL show the two signature relics of each boss the player has beaten, whether each was found and the current chance.

#### Scenario: After the first kill
- **WHEN** a boss was beaten once without a signature relic
- **THEN** both relics are listed as not found, the chance shows 30 %, and below character level 12 the entry says that they drop from level 12
