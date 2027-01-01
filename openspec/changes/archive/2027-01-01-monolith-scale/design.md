# Design

## Settled for implementation
- **Black stays black.** The floor is solid and nothing shows through it. Towers stand outside the walls and rise from the dark; their feet are never lit. This keeps the owner's rule against a visible city under the floor.
- **Fight first.** Nothing tall stands between the play camera and the player. Towers near the camera are cut below the line of sight.
- **One draw call per Zone for the towers.** Stretched modules (rib, slab, duct, broken top) as instances, placed with a random stream of their own from the seed of the level. At most 25,000 triangles on `mid`, none on `minimal`.
- **Tilesets stay distinct.** Each Zone has a row in one table: modules, density, height, haze, bar colour. Colours come from `zonePalettes.ts` only. White Zones get few, huge, clean slabs and one black object.
- **Bars** stand in pairs at equal distances and point to the gate or the boss. They light the ground through the glow decals and baked light that exist, not through more real lights, and wet ground repeats them in the floor material. They stand still with reduced flashing.
- **Limit:** 0.5 ms on the graphics card on `mid`, 1 ms on `high`, measured before and after. What misses its limit is removed.
- **One Zone first**, shown before and after, then the others.

## References
`MOOD.md` pillars and section 11: ref-127, 131, 132, 133 for shape and light, 128, 129, 136 for colour.
