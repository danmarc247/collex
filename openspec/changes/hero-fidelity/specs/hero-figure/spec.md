# hero-figure Specification

## Purpose

How Unit K-04 is built, dressed and loaded for play and for the character screen.

## ADDED Requirements

### Requirement: One design at two levels
The figure of play and the figure of the character screen SHALL come from one design and share joints, proportions and paints. The figure of play SHALL have at most 11,000 triangles, so that body and equipment together stay within 15,000. The portrait SHALL have at most 35,000 triangles. The maps of both SHALL have at most 1024 pixels.

#### Scenario: Both levels in budget
- **WHEN** both files are read
- **THEN** each keeps its limits, every corner hangs on bones the hero skeleton has, and their heights differ by less than 1 cm

#### Scenario: Whole figure without holes to the inside
- **WHEN** the triangles of the figure of play are compared with their corner directions
- **THEN** at least 99 % of them face the way their corners do

### Requirement: Flight suit, not armour
K-04 SHALL wear a pressure suit with vest, webbing, straps and boot shafts. The figure SHALL have no chest muscles, shoulder domes, thigh or shin plates, metal belt or torn hem.

#### Scenario: No armour parts
- **WHEN** the part names of the design are read
- **THEN** none is a breastplate, pectoral, greave plate, thigh plate, bracer or buckle, and vest, webbing, pockets and boot shafts are present

### Requirement: Portrait only when needed
The portrait and its maps SHALL NOT be requested before the character screen opens, and SHALL be used on the tiers high and ultra. Lower tiers SHALL show the figure of play in the same pose. The first picture SHALL show the whole figure; if the portrait cannot be loaded, the figure of play SHALL take its place.

#### Scenario: Nothing at boot
- **WHEN** the preview is created and not opened
- **THEN** no figure is requested

#### Scenario: Tier decides
- **WHEN** the preview opens on mid and on high
- **THEN** mid requests the figure of play and high the portrait

#### Scenario: First picture is complete
- **WHEN** the renderer is ready before the figure
- **THEN** nothing is drawn until the figure is there, and the frame says that it is loading until the first picture

#### Scenario: Every weapon class
- **WHEN** the preview opens with each of the five weapon classes in hand
- **THEN** the portrait is drawn with that weapon, without an error

#### Scenario: Portrait missing
- **WHEN** the portrait fails to load
- **THEN** the figure of play is shown, and the silhouette only if that fails too

### Requirement: True size on screen
The preview SHALL be drawn with the pixels its frame has on screen, at most two per CSS pixel, with smoothed edges.

#### Scenario: Frame changes its size
- **WHEN** the frame of the preview becomes 420 by 450
- **THEN** the picture has that size times the pixel ratio and the camera keeps the proportions

### Requirement: Equipment follows the pose
In the character screen body, armour, chassis marks and weapon SHALL be placed by the same joints and the same pose.

#### Scenario: Gloves at the wrists
- **WHEN** gloves and boots are worn in the standing pose
- **THEN** the middle of each keeps the distance to its joint that it has on the drawn figure, to 5 mm

### Requirement: Dark suit under a calm signal
Without an ailment the cyan rim of body and equipment SHALL have at most a third of its full strength; an ailment SHALL raise it to full strength. The light K-04 carries SHALL give no surface more than it gives at 0.9 m, and SHALL reach the floor unchanged. In play the crown of the helmet SHALL carry no plates. On the character screen the calm rim SHALL lie on one side only, the side of the cyan edge light.

#### Scenario: Own light spares the figure
- **WHEN** a wall stands 0.12 m from the light and another at the distance of the floor
- **THEN** the near one is at most 2.2 times as bright, and the far one as bright as under a plain point light
