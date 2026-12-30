## MODIFIED Requirements

### Requirement: Elites
An elite SHALL have 2.6 times health, 1.4 times damage and 1.2 times body radius, resist knockback by an extra factor of 1.3, drop at least one item and 2.5 times the Scrip (under Hierarchy, what the replaced enemy drops), and be shown with a distinct marker. Elites SHALL appear as leaders of one in four packs, as the guards of the elite or boss room, and by promotion at wake time: each non-elite member of a waking pack becomes elite with probability Friction divided by 400.

#### Scenario: Reference values <!-- scenario-id: enemies-elites-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Friction | Promotion chance per member |
|---|---|
| 0 | 0 percent |
| 20 | 5 percent |
| 50 | 12.5 percent |
| 100 | 25 percent |

A pack of 6 waking at Friction 100 has 1.5 promotions on average. A promoted enemy keeps its health share: an enforcer at 50 percent of 110 becomes 143 of 286.

#### Scenario: No Friction no promotion
- **WHEN** 1000 packs of 5 wake at Friction 0 with no elite leaders
- **THEN** no promotion happens

#### Scenario: Promotion at Friction 100
- **WHEN** 4000 non-elite enemies wake at Friction 100
- **THEN** about 1000 become elite

#### Scenario: Promotion keeps the health share
- **WHEN** a damaged enforcer at 55 of 110 health is promoted
- **THEN** its health is 143 of 286

#### Scenario: Elite drops
- **WHEN** an elite dies
- **THEN** at least one item drop is emitted

#### Scenario: Guards gate the exit
- **WHEN** the last enemy of the elite or boss room dies
- **THEN** the exit opens
