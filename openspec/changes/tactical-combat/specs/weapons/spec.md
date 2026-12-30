## MODIFIED Requirements

### Requirement: Arc-Baton builds Static Charge
The Arc-Baton class SHALL swing quickly, add 12 Static Charge per enemy hit and 18 stagger per hit, and detonate when the debt reaches 100 or more. The detonation SHALL reset the debt to 0 and hit every enemy within 3.5 m of the player for 3 times the weapon damage with a crit roll, 100 stagger and 0.8 m of knockback, and emit a static event. The debt SHALL also reset to 0 on respawn.

#### Scenario: Debt per swing
- **WHEN** each swing hits three enemies
- **THEN** the debt after swings 1, 2 and 3 is 36, 72 and 108 and swing 3 detonates and resets it to 0

#### Scenario: Detonation on the ninth hit
- **WHEN** nine single-target hits land with a Shock Baton
- **THEN** the ninth emits a static event with radius 3.5 and the debt is 0

#### Scenario: Debt scales with crowd size
- **WHEN** each swing hits three enemies
- **THEN** the third swing detonates

#### Scenario: Detonation damage
- **WHEN** the detonation fires with weapon damage 9 and no crit
- **THEN** every enemy of armour 0 within 3.5 m takes 27.0

#### Scenario: Detonation staggers
- **WHEN** a Proxy Frame is in range of the detonation
- **THEN** its stagger bar fills at once and it enters the stagger state for 12 steps

#### Scenario: Respawn clears the debt
- **WHEN** the player dies with 60 Static Charge and respawns
- **THEN** the debt is 0
