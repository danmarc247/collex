# Verification: NPC and Lore Generation

## Test References
- `tests/unit/sim.test.ts` (or equivalent simulation test suite verifying determinism and purity)

## Verification Steps
1. Run `openspec validate npc-and-lore-generation` to verify schema compliance.
2. Run `npm run spec:trace` to update spec traceability.
3. Verify zero usage of `Math.random()`, `Date.now()`, `three`, or DOM imports in `src/sim/`.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Generating lore text deterministically | Planned check in `tests/unit/sim/traceryLore.test.ts` | Collex-lmux | Pending |
| Generating NPC callsigns and barks | Planned check in `tests/unit/sim/traceryLore.test.ts` | Collex-lmux | Pending |
