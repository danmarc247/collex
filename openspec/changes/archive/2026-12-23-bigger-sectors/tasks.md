## 1. Measure first

- [x] 1.1 Record for Build 136, per theme and for depths 1, 6 and 12: side, floor cells, rooms, enemies, enemies per 100 floor cells, generation time, step time with all awake, draw calls and triangles at mid and ultra
- [x] 1.2 Move the two wall-clock checks (step budget, generation time) from `tests/unit` to `tests/bench`

## 2. Make room

- [x] 2.1 Finish `Collex-zg4` (walls and floors in chunks that can be culled) and `Collex-acg` (actors only for enemies near the player) or show by measurement that the first step fits without them
- [x] 2.2 Raise the schema limit to 320 and `STACKS_SCALING.maxSize` to match

## 3. Grow

- [x] 3.1 Step one: sides times 1.25; room and corridor counts follow area
- [x] 3.2 Enemy totals follow floor area so density does not drop; report where the spawn cap binds
- [x] 3.3 Minimap and world map scale to the larger sector
- [x] 3.4 Re-measure (as 1.1); if every budget holds, step two: sides times 1.5, and re-measure again

## 4. Tests

- [x] 4.1 Unit tests for every scenario of the `sector-scale` spec
- 4.2 Regenerate level, snapshot and screenshot goldens with the reason in the commit **Moved.** Level goldens are done. Golden pictures: Collex-nv8.

## 5. Review

- [x] 5.1 Owner plays a sector of each theme at the new size and signs off size and density (approved by the owner on 23 Dec 2026 as built)
- [x] 5.2 If the spawn cap cuts density, owner decides on the cap (owner chose growing sectors, see change growing-sectors)
