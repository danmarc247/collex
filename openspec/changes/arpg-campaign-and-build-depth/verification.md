# Verification Traceability: arpg-campaign-and-build-depth

Planned test suites (created during implementation — see tasks 5.1–5.4):
- Campaign Structure unit suite (Directives, rollback, Transit Relays, Return Tether, Checkpoints, Field Events, Sync Streak, Boss Bulkheads)
- Modular Skill and Build Depth unit suite (Linked Support Modules, out-of-combat swaps, Keystones, Currency Fabrication, Sutra Hostile Modifiers)
- Charge Canisters and Combat Layers unit & perf suite (Canister refill/use, Evasion entropy, Armor mitigation, Capacitor Shield recharge, two-stage Conversion, Penetration isolation, 4 ms step budget)
- Browser integration suite (WebGPU/TSL beacons, shield shimmer, Boss Bulkhead gate, HUD panels, WebGL 2 fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Completing a Directive advances the Act state machine and unlocks the next gate | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Rolling back to a completed Directive resets active sector progress deterministically | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Activating a Transit Relay permanently unlocks cross-sector travel | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Locked Transit Relays reject travel requests | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Completed Return Tether transits to Outpost and preserves return coordinates | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Incoming damage interrupts Return Tether channeling | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Fatal damage revives Unit K-04 at the last recorded Checkpoint | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Completing a timed Field Event awards deterministic bonus loot and currency | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Sustained rapid kills trigger Sync Streak XP payout on timer expiry | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Boss crosses phase threshold, shifts behavior, and unlocks Act gate on defeat | Planned unit test (campaignStructure) | TBD | Pending implementation |
| Linked Support Modules modify Active Rig Skill damage, cost, and projectile count | Planned unit test (modularBuildDepth) | TBD | Pending implementation |
| Duplicate Support Modules on one Rig Skill apply only the highest tier | Planned unit test (modularBuildDepth) | TBD | Pending implementation |
| Out-of-combat Tactical Mod Variant swap changes skill damage type immediately | Planned unit test (modularBuildDepth) | TBD | Pending implementation |
| In-combat skill module swap is rejected safely | Planned unit test (modularBuildDepth) | TBD | Pending implementation |
| Thermal Overdrive converts damage to thermal and zeroes non-thermal output | Planned unit test (modularBuildDepth) | TBD | Pending implementation |
| Kinetic Lock converts Reactive Evasion into Ballistic Armor and disables evading | Planned unit test (modularBuildDepth) | TBD | Pending implementation |
| Calibrator upgrades common gear and Fabrication Bench adds deterministic affix | Planned unit test (modularBuildDepth) | TBD | Pending implementation |
| Identical seed and currency sequence produce identical fabricated affixes | Planned unit test (modularBuildDepth) | TBD | Pending implementation |
| Rare hostile rolls deterministic modifier tags that alter combat stats and loot | Planned unit test (modularBuildDepth) | TBD | Pending implementation |
| Defeating hostiles refills Utility Canister charges by tier and Outpost fills to max | Planned unit test (combatLayersAndCanisters) | TBD | Pending implementation |
| Activating a Utility Canister consumes charges and applies its timed effect | Planned unit test (combatLayersAndCanisters) | TBD | Pending implementation |
| Entropy-based Reactive Evasion avoids attacks in a deterministic distribution | Planned unit test (combatLayersAndCanisters) | TBD | Pending implementation |
| Ballistic Armor mitigates small kinetic hits more strongly than heavy hits | Planned unit test (combatLayersAndCanisters) | TBD | Pending implementation |
| Capacitor Shield absorbs hit damage before HP and recharges after 120 undamaged steps | Planned unit test (combatLayersAndCanisters) | TBD | Pending implementation |
| Two-stage conversion scales with both kinetic and thermal multipliers | Planned unit test (combatLayersAndCanisters) | TBD | Pending implementation |
| Over-100-percent conversion normalizes proportionally without inflating base damage | Planned unit test (combatLayersAndCanisters) | TBD | Pending implementation |
| Resistance Penetration applies only to post-conversion hit type and not to ailment DoT | Planned unit test (combatLayersAndCanisters) | TBD | Pending implementation |
| Full combat step with linked skills, canisters, and 3-layer defense stays under 4 ms | Planned unit test (combatLayersAndCanisters) | TBD | Pending implementation |
