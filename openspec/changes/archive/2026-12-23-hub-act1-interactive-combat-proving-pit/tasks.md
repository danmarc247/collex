# Tasks: Ballistics & Calibration Proving Bay

- [x] 1.1 Implement pure-sim `src/sim/systems/provingBay.ts` supporting 3 target presets (`single_standin`, `three_pack_cluster`, `armored_elite`) and deterministic idle reset.
- [x] 1.2 Write unit tests for proving bay target spawn, damage handling, and 3-second idle reset in `tests/unit/provingBay.test.ts`.
- [x] 1.3 Implement live combat telemetry tracker emitting rolling 5-second DPS, peak crit, and total hits via `SimEvent`.
- [x] 1.4 Write unit tests for combat telemetry aggregation in `tests/unit/provingTelemetry.test.ts`.
- [x] 1.5 Implement zero resource penalty rules (no stimpack consumption, death prevention, and rapid energy restore upon exit).
- [x] 1.6 Implement WebGPU/TSL industrial armored dummy silhouettes with hit-flash materials and telegraph ring decals in `src/engine/rendering/provingDummy.ts`.
- [x] 1.7 Implement in-world `WorldTextLayer` damage numbers and compact HUD telemetry card in `src/game/hud/ProvingReadout.ts`.
- [x] 1.8 Run verification and attach screenshot proving bay integration.
