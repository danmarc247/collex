# detail-crossfade Specification

## Purpose

Keep objects visible as the camera crosses a detail boundary while limiting the cost of drawing both meshes.

## Requirements

### Requirement: Detail changes without a jump
Figures, field props and landmarks SHALL change between detail levels over a band of distance in which every pixel comes from exactly one level. Their shadows SHALL change the same way.

#### Scenario: Walking away from a prop
- **WHEN** the camera moves through the band of a prop at walking speed
- **THEN** no two successive frames differ there by more than a quarter of the change between both levels

#### Scenario: Standing in the band
- **WHEN** the camera stands still inside a band
- **THEN** the pattern stands still and no pixel is empty

### Requirement: Cost of the crossfade
A crowd of 60 enemies SHALL need at most as many draw calls as before, and at most 10 % more triangles.

#### Scenario: Crowd in the band
- **WHEN** 60 enemies stand across the band
- **THEN** draw calls and triangles stay in these limits
