# Capability: Destructible Cover

## ADDED Requirements

### Requirement: Breakable Industrial Cover Crates
The simulation SHALL define breakable industrial cover crates with tiered HP values across sectors, blocking projectiles and line-of-sight until destroyed.

#### Scenario: Industrial cover crate absorbs damage and fragments when destroyed
- **GIVEN** an intact industrial cover crate with `100` HP
- **WHEN** weapon fire deals cumulative damage exceeding `100` HP
- **THEN** the cover state transitions to destroyed, removing collision and line-of-sight obstruction
- **AND** a debris dispersal payload is spawned with deterministic scatter vectors

### Requirement: Deterministic Debris Dispersal and Penetration
When destructible cover shrapnel or debris is generated, simulation physics SHALL calculate deterministic scatter trajectories without using Math.random(), and high-caliber weapons SHALL pass remaining penetration damage through shattered cover pieces.

#### Scenario: Bullet penetration passes through partially damaged cover
- **GIVEN** an industrial cover crate at `20` HP
- **WHEN** a high-penetration projectile impacts the crate, destroying it
- **THEN** the remaining projectile damage is carried through to units behind the cover with clamped attenuation
