## MODIFIED Requirements

### Requirement: Affix groups and roll ranges
Affixes SHALL belong to the groups flat and plain (tier 2 up), conditional and refund (tier 3 up) and paradox (tier 6 only). An affix value SHALL be rolled uniformly between its minimum and maximum, times (1 plus its growth per level times (item level minus 1)), rounded, at least 1. Only a tier 2 peak roll SHALL exceed it. Value SHALL be the tier value times (1 plus 0.2 times (level minus 1)) times (1 plus 0.12 per affix) times (1 plus 0.1 per calibration level), rounded, at least 1.

#### Scenario: Affix ranges at level 1
- **WHEN** affixes are rolled at item level 1
- **THEN** flat damage is 2 to 5, flat armour 2 to 4, flat move speed 2 to 4, damage percent 5 to 12, crit chance 3 to 8, crit damage 10 to 25, attack speed 4 to 10, retention 8 to 20, caffeine 5 to 12, dodge distance 5 to 12, detection 1 to 3, splatter 8 to 20, scrip find 5 to 12, stagger 8 to 18, leech 1 to 3 and dodge cooldown refund 5 to 12

#### Scenario: Flat damage growth
- **WHEN** flat damage affixes are rolled at levels 1, 10 and 20 (growth 0.15 per level) on tier 3 and on tier 2
- **THEN** the maxima of tier 3 are 5, 12 and 19 and those of tier 2, with its peak rolls, 6, 15 and 24

#### Scenario: Conditional and refund ranges
- **WHEN** the conditional affixes are rolled at level 1
- **THEN** crit vs. staggered is 10 to 22, damage vs. elites 8 to 18, crit while still 12 to 26, armour in paint 3 to 7 and move speed after dodge 4 to 9

#### Scenario: Value of a plain item
- **WHEN** a level 1 tier 3 item has 3 affixes and calibration 0
- **THEN** its value is round(60 times 1.36), which is 82

#### Scenario: Gems and brick
- **WHEN** a lens gem or cue core of tier 3 and level 1 is valued, and a prop brick
- **THEN** the gem is worth round(60 times 0.7) which is 42 and the brick is worth 0

### Requirement: Tier 6 paradox rules
A tier 6 Artifact SHALL carry 5 or 6 affixes of which 1 or 2 are paradox affixes, one is a refund and the rest are ordinary. A paradox affix SHALL roll its listed maximum times level scaling times a random factor from 2 to 3.5, rounded, and SHALL ignore the ordinary caps of its stat. Paradox affixes SHALL be shown corrupted. A rerolled paradox affix SHALL stay paradox. A new Artifact whose affixes have no price of their own SHALL carry one drawback of its own, and its item card SHALL state it.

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
- **WHEN** a paradox affix is rerolled at the reroll station
- **THEN** the new affix is another paradox affix

#### Scenario: An Artifact states its drawback
- **WHEN** 500 tier 6 items drop at level 30
- **THEN** each names at least one drawback, and wearing it applies that drawback

## ADDED Requirements

### Requirement: Tier 2 peak rolls
Three in ten tier 2 drops SHALL carry one peak roll: one of their affixes lies above its ordinary maximum by at least 1 and at most a quarter of it, whichever is more. No other tier SHALL roll one.

#### Scenario: A tier 2 peak roll beats the best tier 3 value
- **WHEN** 2000 tier 2 and 2000 tier 3 items drop at the same level
- **THEN** about three in ten tier 2 items carry one value above the highest a tier 3 item can roll, and no tier 3 item does
