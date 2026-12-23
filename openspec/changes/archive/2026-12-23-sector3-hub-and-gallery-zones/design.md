# Design: Sector III Hub and Gallery Zones

## Governing Rules & Applicable Skills
- Binding rules: [AGENTS.md](../../../../AGENTS.md).
- Applicable skills: `game-systems`, `threejs-webgpu-tsl`, `look-and-lighting`, `level-generation`, `test-strategy`, `verify-game`.

## Architecture & File Map
### 1. Simulation (`src/sim/`)
- `src/sim/zones/hubGallery.ts` & `src/sim/zones/opticZones.ts`: Zone definitions, spawn tables, and portal connectors for `hub_gallery`, `bloom_gallery`, `triptych_monolith`, and `polarized_prism`.
- `src/sim/systems/laserPrism.ts`: Deterministic raycast laser hazards and triptych gate toggle state machine in fixed steps (`1/60 s`).

### 2. Rendering (`src/game/view/`)
- `src/game/view/zones/galleryOpticView.ts`: Mirror-floor reflective roughness/metalness materials, TSL crystal refraction nodes, and laser beam line meshes.
- `src/game/view/actors/landmarks.ts`: Outpost Hub and zone landmark object builders.

### 3. Verification
- Unit and browser tests covering zone loading, laser hazards, mirror reflections, and pacing.

## Live integration (2026-12-21)

The zone modules existed but the game never ran them. These choices connect them:

- A gallery zone runs in the `foundry` scene and is identified by `level.tilesetId` and
  `level.zoneId`. Sector II hazards, HUD, intercom and the Foundry entry bark are off there.
- Zone mechanics are anchored to the largest room the player does not start in
  (`src/sim/zones/galleryArena.ts`). Monoliths, emitters and prisms snap to reachable cells.
- Bloom flora that blocks movement is recorded in `level.obstacles`, which navigation reads.
- The closed light wall blocks the descent. Interact next to a monolith aligns it, in the order
  left, centre, right; a wrong order resets all three.
- Laser damage goes through `hurtPlayer`, so dodge frames, armour and shields apply.
- The mirror floor keeps `roughness: 0.05`, `metalness: 0.95` and is drawn at opacity 0.35 over
  the floor. This is a look choice that needs the owner's sign-off.
- `?zone=<gallery zone>` enters a zone directly, in test and dev builds only.

Not connected by this change: hub portals do not choose a zone (deploy always starts
`bloom_gallery`), and the Sector III enemy behaviours of `sector3-enemies-and-bosses`.
