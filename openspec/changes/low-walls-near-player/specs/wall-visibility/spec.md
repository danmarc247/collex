# wall-visibility Specification

## Purpose

What the player sees where a wall stands between the camera and the fight.

## ADDED Requirements

### Requirement: Low wall in front of the player
Walls that block the camera’s view of the player SHALL be drawn no higher than 0.35 m. All other walls SHALL keep their full height. This SHALL hold in every Zone and Outpost, for every direction of the camera, except in the last arena, whose walls are a curb.

#### Scenario: Corridor across the view
- **WHEN** the player stands on any walkable place of any Zone, with the camera at rest or turned
- **THEN** no wall hides the player above the low edge, and the nearby floor towards the camera is in view

#### Scenario: Clear view beside the gauge
- **WHEN** the player stands beside the gauge with clear space between their silhouette and the camera
- **THEN** the wall beside the gauge stays at full height even when a corner is close to the player

#### Scenario: Only close by
- **WHEN** a wall stands more than 7 m from the player, or on the far side of the player
- **THEN** it has its full height

### Requirement: Calm lowering
The height of a wall SHALL depend only on where the player and the camera are. It SHALL change without a jump while the player walks. With *Reduced motion* on, the change SHALL take at most 0.3 m of walking.

#### Scenario: Running along a wall and back
- **WHEN** the player runs along a wall and returns the same way
- **THEN** each wall has the same height at the same place both times, and never changes by more than a fifth of its height in one step

### Requirement: The low edge reads as a wall
A lowered wall SHALL keep its foot and SHALL carry a line in the wall edge colour of its Zone along the floor. Full walls SHALL look as before.

#### Scenario: Dark and pale Zones
- **WHEN** a wall is lowered in any Zone
- **THEN** its line differs clearly from the colour beyond the floor

### Requirement: Picture only
Lowering SHALL NOT change collision, sight or the shadows on the floor, and SHALL add no draw call.

#### Scenario: Same game, same shadow
- **WHEN** walls are lowered
- **THEN** the level is unchanged, the walls cast the shadow of their full height, and the walls are drawn with as many calls as before

### Requirement: Outlines for the rest
Player, awake enemies and attack marks that a wall still covers SHALL show as outlines. What a lowered wall leaves in view SHALL NOT also be drawn as an outline.

#### Scenario: Lowered or covered
- **WHEN** one enemy stands behind the lowered part of a wall and another behind the full part
- **THEN** only the second has an outline
