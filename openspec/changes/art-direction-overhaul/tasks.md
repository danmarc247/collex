## 1. Minor figures
- [x] 1.1 Give the shared skeleton lean proportions in one table read by game and exporter, measure the walk clips again
- [x] 1.2 Carry colour, roughness, metal and light per vertex through the kit files and the crowd drawing (depends: 1.1)
- [x] 1.3 Build the Sector I bodies in Blender with the boss recipe and compare them with the references (depends: 1.2)
- [x] 1.4 Rebuild the bodies of Sectors II and III (depends: 1.3)
- [x] 1.5 Rebuild the bodies of Sectors IV and V and of the finale (depends: 1.3)
- [x] 1.6 Rebuild Outpost people and operators to the same standard (depends: 1.3)
- [x] 1.7 Rebuild the crowd versions, check outlines, foot sliding and draw calls, remove the plain chassis (depends: 1.4, 1.5, 1.6)
- [x] 1.8 Edge pass on the bodies of all Sectors and the finale: hard heads, wide shoulders, no costume or prop outlines, with measured tests (depends: 1.4, 1.5)
- [x] 1.9 Menacing stance and movement per role on the runtime pose layer, timings unchanged, with tests and before/after pictures (depends: 1.4, 1.5)
- [x] 1.10 Real textures on every figure: unwrapped bodies, baked normal, occlusion and wear, a shared library of materials, one draw call per body kind (depends: 1.8)
- [x] 1.11 Reactions, deaths, entrances and secondary motion of enemies as layers over the clips, timings unchanged (depends: 1.9)

## 2. Floor paint
- [x] 2.1 Store paint at a density that does not depend on the level size, with bounded uploads
- [x] 2.2 Draw sharp edges, thick rims, scraped middles and drying in the floor shader (depends: 2.1)

## 3. Surface harmony
- [x] 3.1 Define one material palette per Zone and make props, fixtures and rubble take from it
- [x] 3.2 Rework the white Zones and Outpost IV until the furniture belongs there (depends: 3.1)
- [x] 3.3 Give neon a housing, a core and a spill, and limit its hues per Zone (depends: 3.1)

## 4. Menus
- [x] 4.1 Animate opening, closing, tabs, selection and value changes in one motion language

## 5. Audit and proof
- [x] 5.1 Compare every visible element with its reference in one table and fix the weakest ones (depends: 1.3, 2.2, 3.3, 4.1)
- [x] 5.2 Add REVIEW jumps with before and after pictures for figures, paint, white Zones, neon and menus (depends: 1.7, 5.1)
- [ ] 5.3 Close: run `npm run verify`, measure frame time against the budgets and attach the pictures (depends: 5.2)
