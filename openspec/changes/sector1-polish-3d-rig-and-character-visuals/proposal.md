# Proposal: Sector 01 Character & 3D Rig Visual Polish (Unit K-04)

## Overview
Polish the Unit K-04 couture-industrial silhouette, live 5-weapon attachment sync, real-time TSL ailment emissives (`playerGlow.ts`), soft 1024/2048px PCF shadows with watertight `#000000` ceiling framing, and the orbital 3D K-04 rig viewport inside the 3-column Character Sheet modal.

## User-Facing Value
- Immersive, tactile 3D character rendering matching `DESIGN.md` and `MOOD.md` (glossy ceramic helmet, matte charcoal carapace, asymmetric crimson pauldron, weapon attachments).
- Clear real-time visual feedback for status ailments (Burn, Poison, Shock, Low-HP) via live TSL emissives without bloom blowout (`threshold: 0.94`).
- Crisp texel-snapped shadows and absolute matte black void framing across all unwalkable areas.
- Smooth orbital rotation and weapon inspection inside the Character Sheet modal at `<= 16.6 ms` frame budget.

## Scope of Changes
1. **K-04 Silhouette & Weapon Sync**: Live weapon mesh mounting for `halberd`, `baton`, `shotgun`, `rifle`, `proptool` with zero frame-lag swap and shared cached materials.
2. **TSL Ailment Emissive & `k04_player_light`**: Integrate `playerGlow.ts` with `heroMesh.ts` TSL `userData` emissive nodes.
3. **Soft Shadows & Ceiling Framing**: Texel-snapped PCF shadows (`1024` for low/mid, `2048` for high/ultra, `radius: 2.5`) with zero shadow acne and pure `#000000` matte ceiling/void geometry.
4. **Orbital 3D Rig Viewport Parity**: Inside the 3-column Character Sheet (`[I]`), live orbital drag/keyboard/gamepad rotation showing equipped weapon, calibration glow, and ailments, strictly pausing render loop on modal close at `<= 16.6 ms`.
