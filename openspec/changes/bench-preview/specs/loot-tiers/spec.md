## MODIFIED Requirements

### Requirement: Tier 6 paradox rules
A tier 6 Artifact SHALL carry 5 or 6 affixes: 1 or 2 paradox affixes, one refund and ordinary ones. A paradox affix SHALL roll its listed maximum times level scaling times 2 to 3.5, rounded, above the ordinary caps, and SHALL be shown corrupted. Only the reforge of Outpost V SHALL replace it, with another one. A new Artifact whose affixes have no price SHALL carry one drawback, stated on its card.

#### Scenario: Paradox count
- **WHEN** 200 tier 6 items are generated
- **THEN** each has 1 or 2 paradox affixes and 5 or 6 affixes in total

#### Scenario: Paradox ranges at level 1
- **WHEN** paradox affixes are rolled at level 1
- **THEN** splatter is 160 to 280, damage percent 24 to 42, crit damage 50 to 88, crit while still 120 to 210, attack speed 20 to 35, move speed 18 to 32, retention 40 to 70, armour 8 to 14 and leech 6 to 11

#### Scenario: Paradox beats the ordinary cap
- **WHEN** a level 1 paradox damage affix rolls
- **THEN** its value is between 24 and 42 and the ordinary maximum is 12

#### Scenario: Ordinary affixes stay capped
- **WHEN** 1000 level 1 non-paradox flat damage affixes are rolled on tiers 3 to 6
- **THEN** none exceeds 5, and only a tier 2 peak roll reaches 6

#### Scenario: Paradox survives a reroll
- **WHEN** a reroll names a paradox affix at the Reforge Terminal
- **THEN** it is refused without cost, and the affix stays paradox

#### Scenario: An Artifact states its drawback
- **WHEN** 500 tier 6 items drop at level 30
- **THEN** each names at least one drawback, and wearing it applies that drawback
