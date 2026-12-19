## ADDED Requirements

### Requirement: One renderer, one viewport
The avatar view SHALL be drawn by the engine's existing `WebGPURenderer` into the rectangle of a placeholder element in the character tab, using a second viewport and its own camera. It SHALL NOT create another renderer, canvas or WebGL context. The render pass SHALL run only while the CHARACTER tab is open and visible, and SHALL stop within one frame when the tab, the inventory or the page is hidden.

#### Scenario: No second renderer
- **WHEN** the CHARACTER tab is opened and closed 10 times
- **THEN** the page has exactly one WebGL or WebGPU canvas context and the count of GPU buffers and textures is the same after the tenth close as after the first

#### Scenario: Pass only while open
- **WHEN** the inventory is closed
- **THEN** the number of avatar render passes in the next 60 frames is 0

#### Scenario: Both backends
- **WHEN** the view is opened with `?forceWebGL=1` and on the WebGPU backend
- **THEN** the hero is visible in the placeholder rectangle on both (a non-black pixel count above 2 percent of the rectangle in a screenshot of each)

### Requirement: The hero and idle pose
The view SHALL show the hero model of the game (`attachHeroMesh`) lit by a fixed three-light rig, on a flat dark floor disc, 1.7 m tall in a camera frame that fits the figure with 8 percent margin. The initial pose SHALL be `idle` and the initial yaw SHALL be 20 degrees to the figure's right so the helmet visor is seen at an angle.

#### Scenario: Initial state
- **WHEN** the CHARACTER tab opens
- **THEN** `data-avatar3d-pose` is `idle` and `data-avatar3d-yaw` is `20` on the view element

#### Scenario: Framing
- **WHEN** the view is open
- **THEN** the figure's projected bounding box lies inside the placeholder rectangle with at least 8 percent of the height free above and below

### Requirement: Drag to rotate
Dragging horizontally inside the view with the primary pointer SHALL turn the hero about the vertical axis by 0.5 degrees per CSS pixel dragged. ArrowLeft and ArrowRight on the focused view SHALL turn it by 15 degrees. Home and a double click SHALL reset the yaw to 20 degrees. The yaw SHALL be kept in the range 0 to 360. The view SHALL be a focusable element with an accessible name that tells the keys.

#### Scenario: Drag
- **WHEN** the pointer drags 120 px to the right inside the view
- **THEN** `data-avatar3d-yaw` changes from 20 to 80

#### Scenario: Keys
- **WHEN** the view is focused and ArrowRight is pressed 3 times
- **THEN** the yaw is 65

#### Scenario: Wrap
- **WHEN** the yaw is 350 and ArrowRight is pressed
- **THEN** the yaw is 5

#### Scenario: Reset
- **WHEN** the yaw is 200 and Home is pressed, or the view is double clicked
- **THEN** the yaw is 20

#### Scenario: Drag does not close the dialog
- **WHEN** a drag starts inside the view and ends outside the dialog
- **THEN** the dialog stays open and the pointer capture is released

### Requirement: Poses follow slots
Hovering or focusing a slot card SHALL ease the hero to the pose of `SLOT_POSE[slot]` (weapon: `strike`, head: `aim`, chest and gloves: `guard`, as in `character-screen`) in 250 ms with an ease-out curve, and leaving SHALL ease back to `idle`. The slot's trim zone SHALL pulse once at 1.0 to 1.6 times brightness over 400 ms.

#### Scenario: Weapon card focus
- **WHEN** the weapon card is focused
- **THEN** `data-avatar3d-pose` is `strike` within 250 ms and `idle` again within 250 ms after the focus leaves

#### Scenario: Both views agree
- **WHEN** the weapon card is focused
- **THEN** the 2D avatar and the 3D view report the same pose name

### Requirement: Gear shows within one frame
When an item is equipped or unequipped, the view SHALL show it on the next rendered frame: the weapon model of the new weapon's class SHALL replace the old one, and the trim zone of each slot SHALL take the tier colour of the equipped item, or the neutral trim `#2A2E33` when the slot is empty.

#### Scenario: Equip a weapon
- **WHEN** a shotgun is equipped while a halberd was in hand
- **THEN** `data-avatar3d-weapon` is `shotgun` after the next frame and the halberd model is not in the avatar scene

#### Scenario: Trim colour
- **WHEN** a tier 4 helmet is equipped
- **THEN** the head trim colour uniform equals the tier 4 colour `#B455FF` on the next frame

#### Scenario: Unequip
- **WHEN** the helmet is unequipped
- **THEN** the head trim colour is `#2A2E33` on the next frame

#### Scenario: Tier is not colour alone
- **WHEN** a slot card shows an equipped item
- **THEN** the card still shows the tier shape and tier name next to the colour

### Requirement: Reduced motion
Under reduced motion the view SHALL show no idle sway, no automatic turntable and no pulse; a pose change SHALL be applied in the same frame; the hero SHALL stand still on the first frame of the idle clip. Drag and key rotation, which the player drives, SHALL still work. In test mode (`?test=1`) animation time SHALL NOT come from the wall clock.

#### Scenario: Static under reduced motion
- **WHEN** reduced motion is on and 120 frames pass with no input
- **THEN** two screenshots of the view, 60 frames apart, are identical

#### Scenario: Immediate pose
- **WHEN** reduced motion is on and the weapon card is focused
- **THEN** the pose is `strike` in the same frame

#### Scenario: Normal idle
- **WHEN** reduced motion is off and 120 frames pass
- **THEN** the two screenshots differ by less than 2 percent of their pixels (a slow breathing sway of at most 1 cm)

### Requirement: Budgets and fallback
The avatar pass SHALL use at most 40 draw calls and 30,000 triangles, and a viewport of at most 512 by 768 device pixels. It SHALL add at most 1.5 ms of GPU time on the mid tier and SHALL keep the frame time p95 of the open inventory under 16.6 ms on the mid tier. The view SHALL NOT be created on the `minimal` quality tier, or when its creation throws; the CHARACTER tab SHALL then show the 2D avatar only and an `aria-live` note SHALL say so once.

#### Scenario: Counts
- **WHEN** the avatar pass renders one frame
- **THEN** the renderer reports at most 40 draw calls and 30,000 triangles for that pass

#### Scenario: Viewport cap
- **WHEN** the dialog is large (3840x2160 at scale 1.9)
- **THEN** the avatar viewport is at most 512 by 768 device pixels and is scaled up by the browser

#### Scenario: Minimal tier
- **WHEN** the quality tier is `minimal`
- **THEN** no avatar scene is built and the 2D avatar is shown

#### Scenario: Creation throws
- **WHEN** the avatar stage throws while it is built
- **THEN** the CHARACTER tab still opens, shows the 2D avatar and no uncaught error is raised

#### Scenario: Disposal
- **WHEN** the inventory closes
- **THEN** the avatar scene's geometry, materials and render targets are disposed or returned to a pool, and re-opening does not grow GPU memory
