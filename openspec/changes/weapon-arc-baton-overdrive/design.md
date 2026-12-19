# Design: Arc-Baton Weapon Family

## Governing Rules & Applicable Skills
- Binding rules: [AGENTS.md](../../../AGENTS.md).
- Applicable skills: `game-systems`, `threejs-webgpu-tsl`, `look-and-lighting`, `game-feel`, `test-strategy`, `verify-game`.

## Architecture & File Map
- **`src/sim/items/weapons/baton.ts`**: Tier 1–6 Arc-Baton stats, combos, Static Debt.
- **`src/sim/systems/combat.ts`**: AoE discharge and shock synergy logic.
- **`src/game/view/actors/weapons/batonMesh.ts`**: 3D mesh and TSL material.
- **`src/game/view/fx/arcBatonFx.ts`**: Arc-spark particle VFX.
