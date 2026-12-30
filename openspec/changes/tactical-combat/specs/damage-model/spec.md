## MODIFIED Requirements

### Requirement: Stagger and knockback
A hit on a living enemy SHALL add its stagger value times (1 plus the stagger percentage), divided by the enemy's stagger resistance. At 100 the bar SHALL reset and the enemy SHALL stagger: 12 steps for a lesser enemy, also while cold slows it, 40 for an elite or a boss. Knockback SHALL be the hit's knockback divided by the square root of the stagger resistance, and again by 1.3 for elites. Frozen enemies SHALL build no stagger.

#### Scenario: Stagger resistance values
- **WHEN** the resistances of Proxy Frame, runner, drone, heretic, enforcer and understudy are read
- **THEN** they are 1, 0.8, 0.6, 1, 3 and 8

#### Scenario: Baton staggers a Proxy Frame in five hits
- **WHEN** a Shock Baton (base stagger 18, stat +25 percent, so 22.5 per hit) hits a Proxy Frame
- **THEN** the Proxy Frame enters the stagger state on the fifth hit (4 hits give 90)

#### Scenario: Armoured bodies resist
- **WHEN** the same baton hits an enforcer
- **THEN** each hit builds 7.5 and 14 hits are needed

#### Scenario: Stagger lasts 40 steps
- **WHEN** an elite or a boss enters the stagger state at tick T
- **THEN** it does not attack or move until tick T+40

#### Scenario: Flinch of a lesser enemy
- **WHEN** a lesser enemy enters the stagger state at tick T
- **THEN** it does not attack or move until tick T+12

#### Scenario: Knockback of a halberd
- **WHEN** a halberd hit (knockback 1.1) pushes a Proxy Frame, an enforcer and an elite enforcer
- **THEN** the pushes are 1.10 m, 0.64 m and 0.49 m

#### Scenario: Frozen does not stagger
- **WHEN** a frozen enemy is hit
- **THEN** its stagger bar stays unchanged

## ADDED Requirements

### Requirement: Pause between staggers
For 60 steps after its stagger state a lesser enemy SHALL build no stagger, and no hit, relic or light cone SHALL stagger it. A boss SHALL stay immune for 480 steps, an elite not at all.

#### Scenario: Firm after a flinch
- **WHEN** a lesser enemy is hit without a pause
- **THEN** at least 60 steps lie between the end of one stagger and the start of the next
