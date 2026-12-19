## ADDED Requirements

### Requirement: Multi-pellet ballistic spread
Pneumatic cannon weapons across Tiers 1 to 6 SHALL discharge a configurable spread of 8 to 14 discrete pellets per shell in a deterministic conical dispersion pattern derived from the weapon seed and fixed-step simulation frame.

#### Scenario: Firing a Tier 3 Pneumatic Cannon
- **WHEN** the player fires a Tier 3 pneumatic cannon in fixed step
- **THEN** exactly 12 independent pellet projectiles are spawned within the weapon spread cone and registered in the combat system.

### Requirement: Independent per-pellet crits
Each pellet in a pneumatic cannon discharge SHALL evaluate its own critical hit and status ailment application independently using its own rolled probability against the player crit and ailment stats.

#### Scenario: Pellet-by-pellet crit rolls
- **WHEN** 12 pellets strike targets with 20 percent crit chance
- **THEN** each pellet rolls crit independently, yielding a mixed distribution of standard and critical hits in the combat log.

### Requirement: Close-range knockback and stagger
Pneumatic cannon shells SHALL apply stagger buildup and knockback force to struck entities, with impulse magnitude scaling inversely with distance from the muzzle up to point-blank maximum.

#### Scenario: Point-blank enemy stagger
- **WHEN** an enemy is struck by pneumatic pellets within 1.5 meters
- **THEN** maximum stagger buildup and linear knockback impulse are applied, interrupting enemy attack windups.

### Requirement: Slug variant element swapping
Pneumatic cannon loads SHALL support selectable slug variants (`standard`, `incendiary`, `corrosive`) that infuse pellets with thermal burn or chemical toxicity buildup matching the equipped slug type.

#### Scenario: Incendiary slug loading
- **WHEN** incendiary slugs are loaded into a pneumatic cannon
- **THEN** each hitting pellet applies thermal burn ailment buildup alongside physical damage.

### Requirement: Muzzle blast particle and light FX
Firing a pneumatic cannon SHALL trigger a high-intensity muzzle-blast point light flash and directional particle burst in the view layer synchronized with the simulation discharge event.

#### Scenario: Muzzle flash synchronization
- **WHEN** a pneumatic cannon discharge `SimEvent` is processed by the view renderer
- **THEN** a temporary muzzle flash light and particle burst are spawned at the barrel tip for exactly one frame.
