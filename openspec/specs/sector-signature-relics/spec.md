# sector-signature-relics Specification

## Purpose

The relics that the bosses of Sectors II to IV leave, and their limits.

## Requirements

### Requirement: One relic per boss of Sectors II to IV
Each of the nine Zone bosses of Sectors II, III and IV SHALL own exactly one signature relic, and no other source SHALL drop it. Chance, tier, level and the saved record SHALL follow the rule for the signature relics of Sector I.

#### Scenario: Nine bosses, nine relics
- **WHEN** the signature table is read for each Zone of Sectors II to IV
- **THEN** each Zone has exactly one relic, and all nine have different effects that no other item carries

#### Scenario: A boss pays its relic
- **WHEN** a character of level 12 or higher beats one of these bosses at a full chance
- **THEN** its relic drops at tier 4 and the record of that boss counts it as found

### Requirement: Relics of Sectors II to IV
Each relic SHALL do what the reference below says, and its item text SHALL say the same. Bosses and elites SHALL not be staggered, pulled or thrown by these relics. A turret SHALL not be pulled, pushed or thrown by them.

#### Scenario: Every relic acts
- **WHEN** each relic is worn and its trigger performed
- **THEN** its relic event appears, and it does not appear without the relic

#### Scenario: Double Dodge Goggles
- **WHEN** an attack passes through a dodge, and a second one 60 steps later
- **THEN** only the first makes the dodge ready again

#### Scenario: Magnet Gloves
- **WHEN** a weapon hits a normal enemy and another stands 3 m from it
- **THEN** the other one lands beside the first and both stagger

#### Scenario: Contagion Badge
- **WHEN** a burning enemy is slain with another enemy 3 m away
- **THEN** the other one burns, and no combo goes off

#### Scenario: Charged Strike Baton
- **WHEN** a weapon hits after 90 steps without a weapon hit or skill, with two enemies in line behind the target
- **THEN** both take half the damage of a weapon hit, and the next hit reaches neither

#### Scenario: Triple Target Vest
- **WHEN** three weapon attacks within 180 steps each have a different enemy as their nearest target
- **THEN** all three stagger, and hitting one enemy three times staggers none through the relic

#### Scenario: Ricochet Shotgun
- **WHEN** a shot of the player reaches a wall
- **THEN** it flies back from the wall once and ends at the second wall

#### Scenario: Stim Blast Gloves
- **WHEN** a stim is used with enemy shots within 6 m
- **THEN** those shots vanish and normal enemies within 4 m are pushed away

#### Scenario: Running Charge Boots
- **WHEN** the player runs 8 m without stopping and then hits a normal enemy
- **THEN** it is thrown 4 m away and staggers the normal enemies it passes

#### Scenario: Ice Pillar Rifle
- **WHEN** a normal enemy is slain and an enemy shot flies through the place within 180 steps
- **THEN** the shot ends there, and shots of the player pass

#### Reference: Relics of Sectors II to IV

| Boss | Relic | Slot | Effect |
|---|---|---|---|
| Monolith Arbiter | Double Dodge Goggles | head | an attack that passes through a dodge makes the dodge ready again, at most every 180 steps |
| Copper-Oxide Prime | Magnet Gloves | gloves | a weapon hit on a normal enemy pulls the nearest other normal enemy within 4 m into it; both stagger, at most every 150 steps |
| Amber Manifold | Contagion Badge | lanyard | a slain enemy passes its ailments to the nearest enemy within 4 m, at most every 90 steps; an enemy that got them this way does not pass them on |
| Ultraviolet Regulator | Charged Strike Baton | baton | after 90 steps without a weapon hit or skill, the next weapon hit also strikes up to 3 enemies within 6 m behind the target for half damage |
| The Three-Panel Warden | Triple Target Vest | chest | three weapon attacks in 180 steps that each have a different nearest target stagger all three, at most every 180 steps |
| Ruby Chevron Prime | Ricochet Shotgun | shotgun | shots of the player bounce off a wall once |
| Alabaster Coral | Stim Blast Gloves | gloves | a stim erases enemy shots within 6 m and pushes normal enemies within 4 m away by 3 m |
| The Compass Vector | Running Charge Boots | boots | after 8 m of running without a stop, the next weapon hit throws a normal enemy 4 m; normal enemies it passes stagger |
| Gold-Veined Monolith | Ice Pillar Rifle | rifle | a slain normal enemy leaves a column of ice for 180 steps that stops enemy shots, one every 120 steps, at most 2; thrown canisters fly over it |

### Requirement: No endless effects
An effect of these relics SHALL not count as a weapon hit, skill, dodge or stim, so that it can not trigger itself or another of the nine. With all nine active at once, one player action SHALL set off each effect at most once.

#### Scenario: One action, one effect
- **WHEN** all nine effects are active and one attack lands in a dense pack of enemies that carry ailments
- **THEN** each effect acts at most once in the next 60 steps without further input

### Requirement: One relic per boss of Sector V
Each of the three Zone bosses of Sector V SHALL own exactly one signature relic from the reference below, and no other source SHALL drop it. Chance, tier, level and the saved record SHALL follow the rule for the signature relics of Sector I. The named trophies of these bosses SHALL drop as before; the relic comes on top of them.

#### Scenario: Three bosses, three relics
- **WHEN** the signature table is read for each Zone of Sector V
- **THEN** each Zone has exactly one relic, and each relic has an effect that no other item carries

#### Scenario: Trophy and relic
- **WHEN** a character of level 12 or higher beats a boss of Sector V at a full chance
- **THEN** its relic drops at tier 4, the record counts it as found, and its trophy drops too

#### Reference: Relics of Sector V

| Boss | Relic | Slot | Effect |
|---|---|---|---|
| Splintered Weaver | Contagious Decoy Coat | chest | a dodge leaves a decoy that carries the ailments of the player for the time they have left; enemies within 1.6 m of it catch them |
| Celestial Parallax | Undertow Hammer | pole-cannon | every third melee strike pulls normal enemies within 5 m by 2 m; each strike costs 6 energy |
| Cortex Node Zero | Second Blast Badge | lanyard | a detonation goes off once more 42 steps later for half its damage |
