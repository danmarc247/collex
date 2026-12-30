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
K-04 SHALL wear a pressure suit with vest, webbing, straps and boot shafts. Chest equipment SHALL be a layered pressure vest with flat plates, webbing, hoses and a worn number. The figure SHALL have no chest muscles, shoulder domes, thigh or shin plates, codpiece, armour skirt, metal belt or torn hem.

#### Scenario: No armour parts
- **WHEN** the part names of the design are read
- **THEN** none is a breastplate, pectoral, greave plate, thigh plate, bracer or buckle, and vest, webbing, pockets and boot shafts are present

### Requirement: Layered legs
The legs SHALL be dressed in layers: patched outer cloth with folds behind the knee, straps that pull it in, one hard worn plate on each knee, a pocket on the left thigh only and a hose on the right one only.

#### Scenario: Legs in layers
- **WHEN** the parts of the portrait below the belt are read
- **THEN** there are two knee plates, one thigh pocket, one leg hose, and straps on both legs

### Requirement: Portrait only when needed
The portrait and its maps SHALL NOT be requested before play has begun, and SHALL be used on the tiers high and ultra. Lower tiers SHALL show the figure of play in the same pose. The first picture SHALL show the whole figure; if the portrait cannot be loaded, the figure of play SHALL take its place.

#### Scenario: Nothing at boot
- **WHEN** the preview is created and neither prepared nor opened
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

### Requirement: Figure prepared during play
From three seconds after play has begun, the character screen's figure SHALL be prepared once, in idle time and in small steps: files, renderer, maps, shaders and one hidden picture. It SHALL use the graphics device of the game. WebGL 2 SHALL prepare only the files, and tiers without a drawn line nothing. Opening the screen earlier SHALL finish the remaining steps without waiting for idle time. A low device with at most 4 GB of memory SHALL free the figure when the screen closes.

#### Scenario: Play goes first
- **WHEN** the game loads, and play then lasts less than three seconds
- **THEN** nothing is prepared, and later it is prepared exactly once

#### Scenario: Prepared figure
- **WHEN** the preparation is done and the character screen opens
- **THEN** the figure is drawn in the frame that opens it, without a waiting text

#### Scenario: Opened before everything is ready
- **WHEN** the character screen opens during the preparation
- **THEN** the waiting text shows until the figure is drawn, and no step waits for idle time any more

#### Scenario: Device decides how much is prepared
- **WHEN** play begins on WebGPU from mid on, on WebGL 2 from mid on, and on low
- **THEN** the whole figure, only the files, and nothing is prepared

### Requirement: Light strips draw the outline
K-04 SHALL carry a few thin light strips on real edges: collar, pack, shoulders, forearms and boots. Together with the visor ring they SHALL be at most 3 % of the surface turned towards the game camera. They SHALL be part of the body's own maps, take the colour of an ailment, and stay below the level where bloom starts. On white floors they SHALL have a fifth of their light. On dark floors a cold edge on one side and a faint fill SHALL lift the figure off the ground.

#### Scenario: Few strips on real edges
- **WHEN** both figures are seen from eight sides at the angle of the game camera
- **THEN** at most 3 % of the surface turned towards it gives light, and from behind at least 0.5 %

#### Scenario: Every strip holds its light
- **WHEN** time passes and neither health nor ailments change
- **THEN** no strip flickers or drops out; all of them follow the one signal of the visor ring

### Requirement: Polished parts catch the lamps
The hard outer shells of K-04 (helmet, visor, both shoulder shells, forearms, knee plates, boot shafts) SHALL be polished: roughness 0.10 to 0.22 where they are clean, hardly any relief, broken by a few dull places. Cloth, webbing and hoses SHALL stay matt. Polished parts SHALL mirror the nearest lamps and light bars from their real places, so that the streak travels while K-04 passes them, without another light, pass or texture. They SHALL keep a colour of their own where nothing is mirrored.

#### Scenario: A lamp draws one streak on a polished part
- **WHEN** a lamp stands beside a polished and a matt part
- **THEN** the polished one shows a narrow streak below the level where bloom starts, and the matt one nothing

#### Scenario: The streak travels
- **WHEN** the figure passes the lamp
- **THEN** the streak moves across the part

#### Scenario: Lamps on a white floor
- **WHEN** the floor is white
- **THEN** a lamp shows as a soft dark bar and adds no light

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
