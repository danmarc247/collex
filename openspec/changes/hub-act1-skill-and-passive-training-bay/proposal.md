# Proposal

## Why

Inspired by `sector1_polish_plan.md` (`player-ailments-and-dynamic-glow`, `item-granted-active-skills-1234`, `survival-passive-skills-system`), Outpost-04 (`projection_sanctuary`) lacks a dedicated testing facility for players to safely calibrate and evaluate ailment dynamics (Burn, Poison, Shock), survival passive triggers (*Emergency Capacitor*, *Reactive Carapace*, *Evade Phase*, *Kinetic Siphon*), and item-granted active skills (`1-2-3-4`) without permanent death risk or cooldown friction. Adding the **Ailment & Skill Calibration Rig** provides a controlled training bay environment.

## What Changes

- Add pure-sim hub calibration bay logic in `src/sim/systems/hubCalibrationBay.ts` managing hazard pads (*thermal_coil*, *coolant_leak*, *arc_plate*), survival passive trigger simulation (*Simulate Critical Hit*), and instant energy/cooldown reset.
- Add three toggleable industrial hazard test pads in Outpost-04 (`projection_sanctuary`) that safely apply Burn, Poison, and Shock status effects with dynamic TSL glow feedback and zero death risk.
- Add a safe Survival Passive trigger switch (*Simulate Critical Hit*) to test chip triggers and VFX/audio cues.
- Add an instant energy and cooldown reset pad beside the bay for rapid testing of item-granted active skills (`1-2-3-4`).
- Add read-only WebGPU/TSL pad indicators supporting `?forceWebGL=1`.

## Capabilities

### New Capabilities
- `hub-calibration-bay`: Outpost-04 training bay hazard pads, passive trigger simulation, and skill cooldown/energy reset pads with zero death risk.

### Modified Capabilities
- None.

## Impact

- New simulation file `src/sim/systems/hubCalibrationBay.ts`.
- Updates to Outpost-04 hub scene setup in `src/game/scenes/hub.ts` or corresponding district systems to instantiate calibration rig entities and renderers.
- No breaking changes or external dependencies.
