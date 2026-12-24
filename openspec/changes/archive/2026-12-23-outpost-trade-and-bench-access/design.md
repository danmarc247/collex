## Context

See [AGENTS.md](../../../../AGENTS.md). Apply game-systems, ui-input-accessibility, test-strategy and verify-game. Build on the Outpost IV fixes in 662e2cc8. Coordinate optional item fields with the signature relic work before editing saves.

## Goals / Non-Goals

Preserve the value of loot found in play and prevent trade loops. Keep Outpost II working. No engine changes.

## Decisions

Use the shared valuation and persistence rules from `limit-item-resale` (Collex-abmw). Test new item sources against those rules.

Use src/sim/economy/outpostServices catalogs for availability, costs and descriptions. Move IV dispatch into shared handlers before wiring III and V. Validate location, standing, level, target, capacity, Friction and payment before mutation. Keep the standard calibration at IV. Test through step and real panel clicks.

One module, `src/sim/systems/outpostCommands.ts`, runs `outpost_buy`, `outpost_craft` and `outpost_restock` for II to V. The simulation sets level and Friction itself and ignores them in a request. A refusal names its reason in the `outpost_service` event.

III, IV and V use the standard Alloy calibration up to +15. The unused second calibration with its own prices is deleted.

### Reaching positive Friction before V

The HUD calls Friction ENTROPY. It does not decay. Imbue and reforge need 1, the forge 10 and Standing Tier 2. The bench of V shows this while the player has less than 10:

- break a camera post: +8 (`PROPS.cameraFriction`)
- stand still for 8 seconds while an awake pack is within 12 m: +6 (`RATING.stillFriction`)
- return to an outpost from a floor without a kill: +15 (`RATING.emptySectorFriction`)

## Risks / Trade-offs

Agree on Scrip equivalents and rounding for non-Scrip and mixed costs before implementing caps. Verify a normal route to positive Friction before enabling V. If unreachable, record the missing step for a design decision. Keep trial changes pending owner review.
