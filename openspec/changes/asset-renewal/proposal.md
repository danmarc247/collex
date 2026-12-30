## Why

The owner asked on 30 December 2026 that all old, cheap generated models be replaced by new ones from the AILAB asset pipelines. The sculpted Ivory Warden shows the wanted fidelity. Scanned objects, box-built kit parts and reconstructed figures look cheap beside it.

## What Changes

- Every drawn model gets an entry in one origin table: rebuilt, still old, or kept with a reason.
- Scanned objects, weapons, gear, stations, lamps, devices and recorded figures are rebuilt from Blender masters in the figure family's shapes and materials.
- Replaced files, exporters and source rows are removed.

## Impact

- Affected specs: new `asset-renewal`.
- Affected code: `public/assets/props`, `public/assets/field`, `src/game/view/actors/foundry.kit`, `scripts/blender`, `assets-src/SOURCES.md`.
- No change to simulation, collision, timing or balance.
