## ADDED Requirements

### Requirement: Enemies far above the character
An enemy at least 3 levels above the character SHALL take a smaller share of the character's damage and hit
the character harder, and more so with every further level up to 6. Up to 2 levels above, this rule SHALL
change nothing. It SHALL cover direct hits, bolts and elemental damage to enemies.

| Levels above | Damage dealt | Damage taken |
|---|---|---|
| up to 2 | 100 % | 100 % |
| 3 | 40 % | 175 % |
| 4 | 20 % | 250 % |
| 5 | 10 % | 350 % |
| 6 and more | 5 % | 500 % |

#### Scenario: Up to 2 levels above
- **WHEN** a character fights an enemy 2 levels above it
- **THEN** the level gap changes neither the damage dealt nor the damage taken

#### Scenario: Five levels above
- **WHEN** a level 10 character fights a level 15 enemy
- **THEN** the gap leaves 10 % of its damage and multiplies the hits it takes by 3.5

#### Scenario: Elemental damage
- **WHEN** burn or a combo damages an enemy 5 levels above the character
- **THEN** it deals 10 % of its damage

### Requirement: Bosses count with the level of their Zone
Bosses and floor guards stand 3 levels above their Zone. The gap SHALL count 3 levels less for them.

#### Scenario: Boss of an equal Zone
- **WHEN** a level 10 character fights the level 13 boss of a level 10 Zone
- **THEN** the level gap changes nothing

### Requirement: A Zone five levels ahead is out of reach
Template characters of every class at levels 1, 5, 10, 15 and 20 SHALL NOT finish the first Zone at least 5
levels above them within 45 minutes of play.

#### Scenario: Too early
- **WHEN** a scripted player takes such a template into that Zone
- **THEN** it dies or runs out of time before it leaves through the exit
