# Design: First Act (Sector I) Tileset Overhaul

- **Skills:** `threejs-webgpu-tsl`, `look-and-lighting`, `performance-budgets`, `test-strategy`, `verify-game`.
- **Rules:** Follow [`AGENTS.md`](../../../../AGENTS.md), [`MOOD.md`](../../../../MOOD.md), and [`DESIGN.md`](../../../../DESIGN.md). Renderer code imports only `three/webgpu`, `three/tsl`, and `three/addons/*`. Must boot cleanly on `?forceWebGL=1` and stay within `<= 16.6 ms` (60 FPS) and `GAME.md` draw-call budgets.

## Key Architectural Decisions

1. **Zero Extra Draw Calls**:
   - All wall architectural detailing (formwork joints, rainwater runoff streaks, base plinth, ceiling coping shadow, hex corner AO, and per-`wallMode` trim) runs in the single shared `MeshStandardNodeMaterial` per level using `aExpose.x` (normalized height `0..1`) already allocated in `wallGeometry.ts`.
   - All prop PBR improvements (`normalMap`, `roughnessMap`, `metalnessMap`, merged multi-mesh GLBs) still render in 1 `InstancedMesh` per `PropKind`.
   - Floor surface differentiation (`GRATE` honeycomb vs `CONCRETE`/`ASPHALT` brutalist slabs vs `FLOODED` rain-rippled standing water) uses the existing per-`Surface` floor chunk batches in `floorView.ts` while preserving the `floor-<setId>` material naming contract.

2. **Watertight Pure `#000000` Ceilings on All Non-Walkable Cells**:
   - `wallGeometry.ts` continues emitting flat watertight hex ceiling caps over every `Tile.WALL` and `Tile.VOID` cell at uniform `ceilH`.
   - `wallMaterial.ts` continues replacing `outputNode` on all top faces (`isTop = step(0.5, normalLocal.y)`) with pure unlit `0x000000` (`voidV`) and zero emissive, guaranteeing zero model bleeding and zero specular/fog lift.

3. **Strict Anti-Slop Compliance (`MOOD.md`)**:
   - Zero waving procedural ribbons, zero rainbow/animated surface noise, zero translucent floors.
   - All emissive wall accents are muted (`<= 0.22`), strictly architectural (broken conduit stripe, recessed cellular media slits, vertical sanctuary louvers), and disabled when `detail === false` (low/minimal tiers).
