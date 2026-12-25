## ADDED Requirements

### Requirement: Tangential wall velocity projection, depenetration recovery, and wall-respecting combat
When K-04 slides against a blocked hex cell or solid prop, `playerStep` SHALL project inward velocity onto the wall tangent via `projectTangentialSlide` so facing and acceleration stay aligned with the slide. If any body remains overlapping a blocked cell after collision passes, `resolve` SHALL recover it to the nearest clear walkable cell. Click-to-move SHALL invalidate its cached flow field on `walkRevision` changes, respect `roomySteps` and `clearLane`, and stop cleanly instead of grinding against blocked goals. Melee swings, radial/cone/dash skills, echoes, and explosions SHALL require unobstructed wall `lineOfSight`.

#### Scenario: Diagonal wall slide projects velocity and facing along the wall tangent
- **GIVEN** K-04 runs diagonally into a straight hex wall
- **WHEN** `step()` advances into wall contact
- **THEN** the inward normal component of `Velocity` is projected out onto the wall tangent and K-04 does not face straight into the wall while sliding

#### Scenario: Trapped entity recovers to the nearest walkable cell without getting stuck
- **GIVEN** a circle body starts overlapping blocked hex cells
- **WHEN** `resolve()` runs collision depenetration
- **THEN** the body is recovered to a walkable cell with zero solid overlap

#### Scenario: Click-to-move stops cleanly on blocked targets and routes around solid props
- **GIVEN** K-04 receives a click-to-move order targeting a wall, solid prop, or occluded point
- **WHEN** `step()` advances
- **THEN** K-04 routes using `roomySteps` and `clearLane` without grinding indefinitely against the obstacle

#### Scenario: Melee swings and AoE skills do not hit targets through solid walls
- **GIVEN** an enemy stands on the opposite side of a solid hex wall within nominal swing or AoE range
- **WHEN** K-04 performs a melee attack or radial/cone/dash skill
- **THEN** the solid wall blocks the hit and the enemy takes no damage
