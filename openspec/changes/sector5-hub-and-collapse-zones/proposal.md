# Proposal: Sector V: Signal Collapse & Outpost Hub

## Why

The game requires an immersive Sector V finale ("Signal Collapse") featuring the corrupted Outpost Hub `hub_collapse`, three specialized collapse zones (`splintered_web`, `astrolabe_abyss`, `synaptic_cortex`), and the `wet_room_finale` chamber. Currently, these advanced architectural hazards, tensile fracture mechanisms, rotating astrolabe ring arenas, synaptic surge corridors, and Sector V escalation logic do not exist in the simulation or renderer.

## Proposal

1. **Outpost Hub Collapse (`hub_collapse`)**:
   - Introduce Outpost Hub `hub_collapse` state, structural integrity decay triggers, fractured navigation waypoints, and escape route routing in `src/sim/`.
   - Add dynamic hazard emitters, unstable floor tiles, and warning telegraph overlays.

2. **Collapse Zones (`splintered_web`, `astrolabe_abyss`, `synaptic_cortex`)**:
   - **`splintered_web`**: Implement tensile fracture hazards, web-like structural collapse telemetry, and stress-strain simulation steps.
   - **`astrolabe_abyss`**: Implement rotating astrolabe ring arenas with dynamic gravity/orbit shifts and platform alignment checks.
   - **`synaptic_cortex`**: Implement synaptic surge zones, high-voltage neural arcs, and periodic pulse hazards.

3. **Wet Room Finale Chamber (`wet_room_finale`)**:
   - Implement the flooding/pressurized `wet_room_finale` chamber with fluid level accumulation, conduction hazards, and Sector V narrative escalation.

## Out of Scope

- Full procedural world generation beyond Sector V zones.
- New third-party packages or non-source asset bundles.

## Rules & Dependencies

- Adheres strictly to `AGENTS.md` and deterministic fixed-step simulation in `src/sim/`.
- Uses WebGPU/TSL rendering standards.
