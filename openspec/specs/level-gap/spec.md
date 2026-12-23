# level-gap Specification

## Purpose

Make enemies far above the character clearly too hard: they take less damage, hit harder, warn longer and pay less XP. The ordinary level difference factor of XP is in `xp-leveling`.

## Requirements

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

### Requirement: Warning of hits the gap makes heavy
An attack of an enemy at least 3 levels above the character SHALL show its marker for at least 30 steps when,
with the level gap, it can take more than 8 % of the maximum health of a character at the character's own
level without armour. The minimum warning for a character at the enemy's level SHALL still apply.

#### Scenario: Light attack made heavy
- **WHEN** an enemy 3 or more levels above starts an attack that only the level gap lifts above 8 %
- **THEN** its marker shows for at least 30 steps before damage

### Requirement: Less XP far above the character
A kill of an enemy at least 3 levels above the character SHALL pay 40 % of its XP at 3 levels, 20 % at 4,
10 % at 5 and 5 % from 6 levels on, after the factor for the level difference. Bosses and floor guards SHALL
count 3 levels less.

#### Scenario: Kill far above
- **WHEN** a level 10 character kills an enemy of level 15
- **THEN** the gap leaves 10 % of the XP

### Requirement: A Zone five levels ahead is out of reach
Template characters of every class at levels 1, 5, 10, 15 and 20 SHALL NOT finish the first Zone at least 5
levels above them within 45 minutes of play.

#### Scenario: Too early
- **WHEN** a scripted player takes such a template into that Zone
- **THEN** it dies or runs out of time before it leaves through the exit
