## ADDED Requirements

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
