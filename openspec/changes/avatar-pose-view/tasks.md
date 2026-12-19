## 1. Spike and stage

- [ ] 1.1 Spike: draw a lit hero into a scissored viewport after `pipeline.render()` on WebGPU and on `?forceWebGL=1`; record the result and the cost in `design.md`. Stop and ask the owner if it needs a second renderer
- [ ] 1.2 Failing browser tests `tests/browser/avatarView.browser.test.ts`: one context, pass only while open, both backends, framing, initial state
- [ ] 1.3 `src/game/view/avatarStage.ts`: scene, three lights, floor, camera, viewport render, dispose
- [ ] 1.4 `src/game/hud/character/avatarView.ts`: placeholder, viewport rectangle feed, fallback; mount in `characterScreen.ts`

## 2. Interaction

- [ ] 2.1 Failing unit tests for yaw maths (0.5 degrees per px, 15 degree keys, wrap, reset) and the pose ease (250 ms)
- [ ] 2.2 Pointer, key and double click handling; poses follow slot hover and focus; `data-avatar3d-*` probe attributes

## 3. Gear

- [ ] 3.1 Failing tests: weapon class swap, trim colours for equip and unequip, next-frame timing
- [ ] 3.2 Per-slot trim colour uniforms on the hero material (TSL, no raw GLSL) and the weapon swap through `WeaponLibrary`

## 4. Motion and budgets

- [ ] 4.1 Failing tests: static under reduced motion, immediate pose, normal idle sway under 2 percent, counts under 40 draw calls and 30,000 triangles, viewport cap, minimal tier, throw fallback, disposal
- [ ] 4.2 Make them pass; measure GPU time on the owner's machine and note it in `design.md`
- [ ] 4.3 Owner signs off the look of the 3D view at 1280x720 and 3840x2160
