# asset-renewal Specification

## Purpose

Every model in the game comes from the same modern asset work and looks like part of one world.

## ADDED Requirements

### Requirement: Known origin
Every model the game draws SHALL have one entry that names its origin and its state: rebuilt, old, or kept with a reason.

#### Scenario: Missing entry
- **WHEN** a model file or kit part is drawn without an entry
- **THEN** the check fails and names it

### Requirement: No old models left
At the end of this change no drawn model SHALL be a scan, an automatic reconstruction from a picture, or a kit part made only of plain boxes and cylinders. Kept exceptions SHALL carry a reason.

#### Scenario: Closing check
- **WHEN** the table is read before closing
- **THEN** no entry has the state old, and no replaced file remains in the published folder

### Requirement: One family
Rebuilt models SHALL use only their Zone's palette and the shared materials, with worn edges and visible construction at the normal game distance.

#### Scenario: Object beside an enemy
- **WHEN** a rebuilt object stands beside an enemy of the same Zone
- **THEN** its colours stay inside that Zone's palette limits

### Requirement: Play stays the same
Replacing a model SHALL NOT change its footprint, collision, pivot, interaction distance or warning time.

#### Scenario: Same replay
- **WHEN** a recorded run is replayed after the replacement
- **THEN** it ends in the same state

### Requirement: Budgets hold
Each rebuilt model SHALL stay within the limits in `GAME.md`, and a full fight on `mid` SHALL stay at or below 500,000 triangles.

#### Scenario: Full fight
- **WHEN** the crowded benchmark scene runs on `mid`
- **THEN** the triangle count is at most 500,000 and the draw calls are no higher than before

### Requirement: Objects share one wear sheet
Furniture, landmarks and street gear SHALL take chipped paint, grime, scratches and print from one sheet that holds no colour. Bare metal, dirt and ink SHALL come from the palette of the Zone. In a dark Zone a few long edges of an object SHALL shine in the colour of its lamps. It SHALL add no draw call.

#### Scenario: Print on a face
- **WHEN** a street object is built
- **THEN** at most three of its flat, open faces carry a print, upright and inside the face

#### Scenario: Lit edges
- **WHEN** an object with several long worn edges is dressed for its Zone
- **THEN** some of these edges are marked to shine, and fewer than a third of them

### Requirement: Low tier shows the same objects
On the lower quality levels crates, barrels, skips, cooling units, terminals and floodlights SHALL be cut down from the models of the higher levels, near and far, and SHALL keep their outline and their lights.

#### Scenario: Same outline far away
- **WHEN** the far version of one of these objects is compared with its near version
- **THEN** it fills the same space in width, height and depth with at most 132 triangles, and it glows if the near one glows

### Requirement: Flooded slabs of Corroded Noir are broken plates
In Corroded Noir a flooded slab SHALL look like cold grey plates that cracked and sank, with water only on the low ones. It SHALL NOT mirror its surroundings as one closed sheet.

#### Scenario: Flooded slab beside a dry one
- **WHEN** the floor of Corroded Noir is built with a flooded slab
- **THEN** the slab reads its plates from the shared wear picture, and flooded slabs of the other Zones keep their closed sheet of water

### Requirement: Centrepieces have one broken idea each
A rebuilt centrepiece of a Zone SHALL have an outline that no other centrepiece has, and SHALL carry baked colour, wear, relief and light of its own on one material with at most 3,000 triangles. It SHALL use only colours of its Zone. No builder of the model it replaces SHALL remain.

#### Scenario: Baked centrepiece
- **WHEN** a Zone with a rebuilt centrepiece loads
- **THEN** the centrepiece is one draw call, its pictures of colour, roughness, metal, relief and light all differ from corner to corner, and it hides no group of enemies

#### Scenario: Look at a centrepiece
- **WHEN** the owner clicks the review jump of a rebuilt centrepiece
- **THEN** the hero stands beside it and no enemy is near

### Requirement: Main bosses carry baked detail
A rebuilt main boss SHALL have one large shape that no other figure has, and SHALL show relief, wear, dirt and shade from maps of its own of at most 1024 pixels. Its skeleton, clips, height, hit volumes and reach SHALL stay as they were. Polished parts SHALL cover at most a quarter of its surface. The low tiers SHALL load no maps, unless its whole paint is in them, and SHALL still show its shade.

#### Scenario: Files of a boss
- **WHEN** a boss is marked as textured
- **THEN** both of its maps ship, its corners have a place on them, it has at most 6,000 triangles and at most eight attributes at a corner

#### Scenario: Low tier
- **WHEN** a Zone loads on the low tier
- **THEN** the maps of its boss are not fetched, and the boss takes its shade from the colour of its corners

#### Scenario: Maps do not load
- **WHEN** the maps of a boss fail to load
- **THEN** the boss still appears, drawn as on the low tier

### Requirement: The boss of the white Sector is a black mirror
The boss of Sector IV SHALL carry one large black polished sphere, cut into level slices that slipped sideways, around a body with nobody inside. On a white floor the sphere SHALL stay black and mirror a white hall instead of the street, and its pale shells SHALL darken towards their outline. Its whole paint SHALL be in three maps, which the low tiers decode at half their edge length.

#### Scenario: A boss with its paint in maps
- **WHEN** the file of a painted boss is read
- **THEN** it is one drawing with a place in the maps for every corner, its maps are square and at most 1024 pixels, and none of its paint is brown

#### Scenario: On a white floor
- **WHEN** the boss of Sector IV stands on a white floor
- **THEN** more than half of its body stays darker than a sixth of white, and a hit shows on it

### Requirement: The boss of Sector V was cut out of a pane
The boss of Sector V SHALL carry one large dark polished pane behind its body, with the empty outline of a head and shoulders cut out of it and torn into level slices that slipped sideways. In play the pane SHALL stand upright although the body walks bent. The mask SHALL be blank and nobody SHALL be inside. At most three parts SHALL be polished. On dark floors its body SHALL stay readable without a lamp near it.

#### Scenario: On a dark floor
- **WHEN** the boss of Sector V stands in the light of a dark Zone
- **THEN** its body is not a black hole, and a hit shows on it
