# Verification for gameplay-rulebook

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Default placement | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Aspect ratio follows the window | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Snap in the hub and in test mode | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Look-at height | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Fly-by length | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No fly-by in the hub or tests | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Key rotation speed | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Both keys cancel | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 at ed87d726 — opposite rotation keys cancel without suppressing gamepad rotation |
| Wrap | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pitch clamp | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Move keys follow the screen | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Zoom out three steps | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Clamp far | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Clamp near | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Easing | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Smoothing time | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No lead | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No lead in fixed views | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Smoothing against the brief | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Offset size | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Shake decays | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Added shake caps | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reduced motion [id: camera-controls-screen-shake-reduced-motion] | `tests/unit/game/screenFeedback.test.ts`, `tests/unit/game/loop.test.ts` | Collex-gad | PASS 2026-12-22 at 1952c81a — Reduced motion suppressed shake and limited the explosion flash to 0.15. |
| Explosion shake | `tests/unit/game/screenFeedback.test.ts`, `tests/unit/game/loop.test.ts` | Collex-gad | PASS 2026-12-22 at 1952c81a — Explosion shake was 0.6 with motion enabled. |
| Shake is presentation only | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Hero view | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Fixed ignores zoom | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Play restores | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Unknown view | `tests/browser/fixedStepHooks.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — unknown camera rejects before any view mutation or frame |
| Letters and arrows are equal | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pressed lasts one frame | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Auto-repeat is ignored | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Remapping | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Mouse buttons are codes | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Typing does not move | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Blur releases | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No scroll on Space | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Right click is not a menu | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Centre of the screen | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Sky keeps the old aim | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Minimap rotation | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Outside the canvas | `tests/unit/rulebook/camera-controls.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Level one tier one is the base | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Level and tier multiply | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Worked values | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Level clamp | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Fixed stats do not scale | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Calibration three | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Affixes are not calibrated | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cap [id: damage-model-calibration-raises-base-stats-cap] | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Calibration of armour and retention | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Sum of four items | `tests/unit/rulebook/damage-model.test.ts`, `tests/unit/sim/levelPersistence.test.ts` | Collex-wpal | Vitest passed 2026-12-23 |
| Health rises with retention | `tests/unit/rulebook/damage-model.test.ts`, `tests/unit/sim/levelPersistence.test.ts` | Collex-wpal | Vitest passed 2026-12-23 |
| Unequip lowers the maximum | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Percentages add before multiplying | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stage two and defence | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Order of stages | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Character level multiplies weapon damage | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Unarmed base | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Class base when the sheet is empty | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Rounding | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Floor [id: damage-model-the-damage-pipeline-floor] | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Base chance | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Crit multiplier | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Chance and multiplier table | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Shearing tail does not crit | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Still bonus needs a rifle | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Rifle still bonus | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Deterministic rolls | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Flat subtraction | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Fragile ignores armour | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Floor of one | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Armour counts once per attack | `tests/unit/sim/splitHitArmour.test.ts` | Collex-nb02 | Vitest passed 2026-12-22 |
| Fragile stays on the pack | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Conditions by affix | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Elite bonus only on elites | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Staggered target | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Paint armour | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Dodge window | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Armour 20 against an elite slam | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Armour table | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Armour never reaches immunity | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Iframes negate | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Death at zero | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stagger resistance values | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Baton staggers a stand-in in five hits | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Armoured bodies resist | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stagger lasts 40 steps | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Knockback of a halberd | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Frozen does not stagger | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Three percent of a big hit | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cap at maximum | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No leech on explosions | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Dead players do not heal | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Crit kill splashes | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Plain kill does not | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No chain | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example A, starter halberd on a stand-in | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example B, halberd finisher on an enforcer | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example C, a Contraband halberd at level 5 | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example D, shotgun | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example E, rifle on the foundry boss | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example F, Austerity fragile pack | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example G, Chromatic Shearing against armour | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example H, Static Debt detonation | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example I, unarmed against the boss | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Example J, damage taken | `tests/unit/rulebook/damage-model.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Station in range | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Out of range | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Nearest wins | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Denied changes nothing | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Crate Scrip | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tape from scrap | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Redactions only through Friction | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Starting purse | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Buy with enough Scrip | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cannot afford [id: economy-stations-merchant-09-stock-and-purchases-cannot-afford] | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Bag full | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stock size and first slot | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tier mix | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 29809a55 — Tier mix once Rare is unlocked: 10000 merchant entries are about 50, 35 and 15 percent tiers 1, 2 and 3 |
| Sell a bag item | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Equipped items are refused | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Buy a stim | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stim cap | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Prop brick sells for nothing | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Distinct lenses | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Price of a level 1 lens | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Buying a lens | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Lens is not equippable | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Price in Redactions | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Not enough Redactions | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Purchase | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Telemetry log | `tests/browser/hud.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium verified deaths 2, sectors 3 and depth 6, then a refresh after another death. |
| Gamble pays the price | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Brick rate | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tier 1 only at the lowest ceiling | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — the first two vending ceilings permit only Common then only Uncommon gear |
| Tier 6 follows Friction | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 781e7313 — Tier 6 follows Friction at Lv 25+ and is strictly gated at Lv 1 |
| Cannot afford [id: economy-stations-vending-machine-pull-cannot-afford] | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Scrap a tier 3 | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Equipped items cannot be scrapped | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Brick | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Calibration is not lost value | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Calibrate once | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Not enough Tape | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cap [id: economy-stations-prop-table-calibration-cap] | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Equipped items can be calibrated | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Gems are refused | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Socket a lens | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Replace returns the old gem | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Non-frames are refused | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cue goes to the cue socket | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reroll keeps count | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| New affix differs | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Out of range index | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Not enough Scrip | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Restock changes the stock | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Death leans toward armour | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pre-calibrated by deaths | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Calibration is capped | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Return from a sector also restocks | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Equip swaps | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Unequip needs room | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stim at half health | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stim at full health is refused | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Second stim restarts the timer | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-enemy-stats-and-level-scaling-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Level three stand-in | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Elite enforcer at level 3 | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stacks level table | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Player outruns most kinds | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-shared-behaviour-states-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Every strike is telegraphed | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stagger cancels the strike | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cooldown spaces attacks | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Dead player calms the room | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Frozen is not hit-stunned twice | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-stand-in-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Swing hits inside the arc | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Swing misses behind | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Wind-up length | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Crowd at a door | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-runner-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Lunge hits once | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Dodging the lunge | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Runner flanks | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Backs away | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-enforcer-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Slam is a circle | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Slam throws far | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Slam centre is fixed | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Slow body is outrun | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-heretic-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Throw is dodgeable by walking | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pool slows | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Keeps distance | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Aim is fixed at the start | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-drone-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| One hit kills | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Zap passes through iframes | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Ignores ochre | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Range check | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-understudy-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| First attack is the slam | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Summons at sixty percent | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Second summon | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Leash pause | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Missed Mark does nothing | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pack wakes together | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Walls hide the pack | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Damage wakes | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Neighbouring packs may follow | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Start is clear | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-elites-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No Friction no promotion | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Promotion at Friction 100 | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Promotion keeps the health share | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Elite drops | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Guards gate the exit | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No stacking | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Big pushes small | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Player body blocks | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Dodge ghosts through | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: enemies-death-corpse-and-foam-reference-values] | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Corpse lasts five seconds | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Foam marks the cell | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Paint stays | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Death rolls loot and rating | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Sixty hertz display runs one step per frame | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Short frames run no step | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Long frames are clamped | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Frame is clamped before use | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Remainder carries over | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Frame delta never reaches the simulation | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Events are cleared first | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tick advances exactly once per step | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Commands before player | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — commands run before player: equipping Telephoto Rifle + attacking in same step uses 12-step windup |
| Dodge beats a same-step strike | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — dodge started this step beats a same-step enemy strike and ends with iframes = 12 |
| Kill shows in the same step | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — kill shows in the same step: death event, compliance event, and incremented kill counter |
| Interpolated position | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — interpolation between PrevPosition and Position at alpha 0.5; teleport does not smear |
| Teleport does not smear | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — interpolation between PrevPosition and Position at alpha 0.5; teleport does not smear |
| Rendering does not write | `tests/browser/levelView.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 80c6db36 — Frames do not change the snapshot: rendering never writes to the simulation |
| HUD gets copies | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 80c6db36 — reading summary does not mutate simulation state and holds plain JSON values |
| Pause stops the simulation | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — pause stops simulation and resume continues at next tick without catch-up burst |
| Resume continues exactly | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — pause stops simulation and resume continues at next tick without catch-up burst |
| Death changes the screen | `tests/unit/sim/rulebook-loop-movement.test.ts`, `tests/e2e/death-recap.spec.ts` | Collex-84ig | PASS 2026-12-23 — Chromium case 29 at 0513cb04 showed the death screen after lethal burn and redeployed successfully. Before the fix, the same batch scrapped the item on respawn. On the corrected dispatcher, the marked item survives the respawn batch and a fresh salvage request works on the next step. |
| Escape in a station panel closes the panel first | `tests/browser/hud.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — station panel: gate travel, vending gamble, esc closes via intent |
| Audio follows the flow | `tests/browser/audio.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 29809a55 — hiding the page pauses play and suspends the shared audio context until visible |
| Hit-stop leaves results equal | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 80c6db36 — hit-stop durations match spec and hit-stop never alters simulation summary at tick 900 |
| Hit-stop delays steps, not time inside a step | `tests/unit/game/loop.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — a player hit skips two frames without banking missed steps |
| Soup is not stopped by trash hits | `tests/unit/game/screenFeedback.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — ten ordinary hits in sixty steps never stop play |
| Player hit stops briefly | `tests/unit/game/screenFeedback.test.ts`, `tests/unit/game/loop.test.ts` | Collex-gad | PASS 2026-12-22 at 1952c81a — Player damage held the accumulator for two 60 Hz frame intervals. |
| Reduced motion [id: game-loop-hit-stop-is-presentation-only-reduced-motion] | `tests/unit/game/screenFeedback.test.ts`, `tests/unit/game/loop.test.ts` | Collex-gad | PASS 2026-12-22 at 1952c81a — Reduced motion suppressed the two-step hurt freeze. |
| Test mode has no hit-stop | `tests/browser/fixedStepHooks.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — step(120) advances exactly 120 ticks without presenting |
| Level event first | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — level change emits level event first, clears paint and non-player entities, and derives deterministic seed |
| Paint is cleared | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — level change emits level event first, clears paint and non-player entities, and derives deterministic seed |
| Everything but the player is replaced | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — level change emits level event first, clears paint and non-player entities, and derives deterministic seed |
| Hub arrival heals | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — hub arrival heals to full HP, refills stims to at least 2, and restocks vendors |
| Seed of a level | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — level change emits level event first, clears paint and non-player entities, and derives deterministic seed |
| Step is exact | `tests/browser/fixedStepHooks.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — step(120) advances exactly 120 ticks without presenting |
| Frame is one step | `tests/browser/fixedStepHooks.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — a frame advances one tick and presents exactly once |
| Idle test page does not run | `tests/browser/fixedStepHooks.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — two seconds of idle browser time advance no simulation tick |
| Snapshot has no clock | `tests/browser/fixedStepHooks.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — fresh simulations produce identical snapshots across different frame times |
| Order is kept | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 80c6db36 — command queue preserves order (sell then buy), ignores commands when dead, refuses out-of-range, and empties |
| Dead flow ignores commands | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 80c6db36 — command queue preserves order (sell then buy), ignores commands when dead, refuses out-of-range, and empties |
| Out of range is refused | `tests/unit/rulebook/economy-stations.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — scrapping four metres from the Prop Table is denied and leaves the item intact |
| Queue is emptied | `tests/browser/fixedStepHooks.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — the three queued commands are consumed once |
| Tier table | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tier 1 has no affixes | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 781e7313 — Tier 1 has zero affixes (pure base): 200 items generated |
| Tier 2 has one or two direct affixes | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 781e7313 — Tier 2 has 1-2 direct (flat/plain) affixes and no conditionals: 200 items generated |
| Tier 3 has a refund | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tier 4 carries a relic rule | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tiers 5 and 6 have sockets | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No affix twice | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tier is not colour alone | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Affix ranges at level 1 | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Flat damage growth | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Conditional and refund ranges | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Value of a plain item | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Gems and brick | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No tier above the ceiling | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — ten thousand rolls at every pre-Artifact ceiling stay in range |
| Tier 6 needs level 25 | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 781e7313 — Tier 6 is gated below Lv 25 and scales linearly with Friction at Lv 25+ |
| Table values | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Elite adjustments | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Scrip always drops | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stand-in item rate | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Elite always drops an item | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Heretic rolls twice | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Scrip scaling | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tape amount | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Items carry the enemy's level | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 29809a55 — Items carry the enemy level: a level 8 enemy drops level 8 items |
| Multiplier values | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cap at certainty | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Elites unaffected | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Weapon bases | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Armour bases | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Kind weights | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Relic at tier 4 | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Exotics are rare | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Exotic share at tier 5 | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Gem stats | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Frame gets its sockets | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Gem adds its stat | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Bag frames do nothing | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Wrong socket | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Paradox count | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Paradox ranges at level 1 | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Paradox beats the ordinary cap | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Ordinary affixes stay capped | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Paradox survives a reroll | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Chance table | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No Friction no Redactions | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Amount steps | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Camera post | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pickup delay | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Magnet radius | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Detection widens the magnet | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Full bag leaves items | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stims cap at five | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Dropped item is not re-taken | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 781e7313 — Dropped item is not re-taken automatically: it requires manual pickup when returning |
| New run inventory | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stim floor in the hub | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stim floor does not remove | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Walk east for one second | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — walk east for 60 steps from rest covers 7.735 +/- 0.05 m |
| Release stops within two steps | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — releasing move keys from top speed stops in 2 steps covering 0.065 +/- 0.01 m |
| Diagonal is not faster | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — diagonal input (1, 1) covers the same distance as single-axis input within 0.05 m |
| Move speed stat applies | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — moveSpeedPct 9 raises top speed to 8.502 m/s |
| Walls stop and slide | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — running diagonally into a wall slides along it without overlapping wall hexes |
| Solid props block until broken | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — solid prop blocks player until broken, then cell becomes walkable |
| Default camera maps W to north-west | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — camera basis matches spec table at 0, 45, 90, and 180 degrees |
| Opposite keys cancel | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — arrow keys equal letter bindings and opposite keys cancel to zero movement |
| Rotating the camera keeps screen-relative control | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — camera basis matches spec table at 0, 45, 90, and 180 degrees |
| Arrow keys equal letters | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — arrow keys equal letter bindings and opposite keys cancel to zero movement |
| Arrive and clear | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — arrive and clear: moveTo 10 m away ends within 0.5 m and sets moveTo to null |
| Keys win | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — keys win: pressing a move key clears moveTo in that step |
| Wall goal glides | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — wall goal glides: moveTo inside wall hex walks toward it without overlap |
| Path around an obstacle | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — path around an obstacle wall with a gap to the side |
| Close goals go straight | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — close goal within 3 m in line of sight steers straight toward it |
| Face the walk | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — face the walk: walking south from rest approaches facing 0 within 3 steps |
| Face the aim while attacking | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — face the aim while attacking: turns toward +pi/2 at 0.7 rad/step |
| Dodge sets facing | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — dodge west sets facing immediately to -pi/2 in the start step |
| Orb-walk | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — orb-walk cancels recovery into move and keeps combo window open; wind-up does not cancel |
| Not in wind-up | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — orb-walk cancels recovery into move and keeps combo window open; wind-up does not cancel |
| Dodge covers 7.8 m | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — per-step dodge table matches src/sim/tuning.ts (steps 0, 1, 2, 3, 13, 14) and sums to 7.8 m |
| Roll front-loads distance | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — per-step dodge table matches src/sim/tuning.ts (steps 0, 1, 2, 3, 13, 14) and sums to 7.8 m |
| No intent rolls toward the pointer | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — no intent rolls toward pointer; no intent and close pointer rolls along facing |
| No intent and no pointer rolls forward | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — no intent rolls toward pointer; no intent and close pointer rolls along facing |
| Waders lengthen the roll | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — dodgeDistancePct 6 lengthens the roll to 8.268 +/- 0.05 m |
| Wall cuts the roll short | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — wall 3 m ahead cuts dodge short without overlap |
| Iframes cover the first 12 steps | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — iframes protect step 11 of a dodge and expire by step 12 |
| Cooldown spacing | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — cooldown spacing: 37 steps base, 34 with 12% cooldown, 19 at 80% floor |
| Cooldown stat shortens spacing | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — cooldown spacing: 37 steps base, 34 with 12% cooldown, 19 at 80% floor |
| Cancel recovery | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-23 — dodge cancels halberd wind-up (step 6) and recovery (step 20) |
| Cancel wind-up | `tests/unit/sim/rulebook-loop-movement.test.ts`, `tests/unit/sim/swingInput.test.ts` | Collex-gad | Vitest passed 2026-12-23 — dodge cancels halberd wind-up (step 6) and recovery (step 20) · Early press: the wind-up is cancelled and the swing never lands |
| Press in the active part | `tests/unit/sim/swingInput.test.ts` | Collex-gad | Vitest passed 2026-12-23 — Press during the active part: the dodge starts on the first recovery step |
| Dodge costs 20 | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — energy: dodge costs 20, refused below 20, no regen while rolling, kills add 10, caffeine raises cap |
| Refusal below cost | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — energy: dodge costs 20, refused below 20, no regen while rolling, kills add 10, caffeine raises cap |
| Kills refill | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — energy: dodge costs 20, refused below 20, no regen while rolling, kills add 10, caffeine raises cap |
| No regeneration while rolling | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — energy: dodge costs 20, refused below 20, no regen while rolling, kills add 10, caffeine raises cap |
| Caffeine raises the cap | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — energy: dodge costs 20, refused below 20, no regen while rolling, kills add 10, caffeine raises cap |
| Cyan speeds | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — paint effects: cyan 9.75 m/s, ochre 4.68 m/s, crimson cosmetic 7.8 m/s; attack slows to 2.34 / 6.63 m/s |
| Ochre slows | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — paint effects: cyan 9.75 m/s, ochre 4.68 m/s, crimson cosmetic 7.8 m/s; attack slows to 2.34 / 6.63 m/s |
| Crimson is cosmetic | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — paint effects: cyan 9.75 m/s, ochre 4.68 m/s, crimson cosmetic 7.8 m/s; attack slows to 2.34 / 6.63 m/s |
| Attack slows the body | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — paint effects: cyan 9.75 m/s, ochre 4.68 m/s, crimson cosmetic 7.8 m/s; attack slows to 2.34 / 6.63 m/s |
| Big hit staggers the player | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — hit reaction: >= 15% max HP staggers for 10 steps; < 15% does not; attack resists stagger; knockback pushes 3 m |
| Small hit does not | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — hit reaction: >= 15% max HP staggers for 10 steps; < 15% does not; attack resists stagger; knockback pushes 3 m |
| Attack is not interrupted | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — hit reaction: >= 15% max HP staggers for 10 steps; < 15% does not; attack resists stagger; knockback pushes 3 m |
| Slam throws the player | `tests/unit/rulebook/enemies.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 29809a55 — Slam throws far: the player is moved 3.0 m directly away from the slam centre |
| Footfall spacing | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — footfalls every 0.95 m, wet on asphalt/flooded/paint, stillness counter, and no footfalls during dodge |
| Wet surfaces | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — footfalls every 0.95 m, wet on asphalt/flooded/paint, stillness counter, and no footfalls during dodge |
| Stillness counter | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 — footfalls every 0.95 m, wet on asphalt/flooded/paint, stillness counter, and no footfalls during dodge |
| Dodge makes no footfalls | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — footfalls every 0.95 m, wet on asphalt/flooded/paint, stillness counter, and no footfalls during dodge |
| Reference values [id: progression-session-loop-and-scene-graph-reference-values] | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Gate to the tenement | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Gate to a Sector I zone | `tests/unit/sim/sector1Gate.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 80c6db36 — All three zones play from the gate through every floor to the boss and back |
| Sector II is closed to a new character | `tests/unit/sim/sector1Gate.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 80c6db36 — A new character can only start zone 1, and Sector II is closed |
| Gate needs presence | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tenement leads to the foundry | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Foundry leads home | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stacks descend | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Leaving early | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: progression-exit-opens-when-the-guards-are-dead-reference-values] | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Exit opens | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Others do not count | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Closed exit does nothing | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Hub has no exit | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: progression-level-seeds-and-repeatability-reference-values] | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Same state, same level | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Clearing changes the next layout | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Death keeps the layout | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Hub is fixed | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Parameter rows | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Caps | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Foundry has a boss | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Camera posts | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Retry limit | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Floor table | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Deeper is denser | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Level formula | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Enemy stats follow the level | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Caps hold | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Plywood appears on floor 4 | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Best depth follows | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| New run | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Progress raises the shop | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Drops follow the enemy | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Gamble level | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: progression-run-counters-and-telemetry-reference-values] | Planned check in `tests/unit/rulebook/progression.test.ts` | Collex-gad | Pending |
| Kill count | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Deaths count when the player dies | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Exit counts, hub travel does not | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Telemetry in the panel | `tests/browser/hud.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at ed87d726 — the Supervisor log shows the current run counters and refreshes after a death |
| Death event | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Game closed on the death screen | `tests/unit/sim/deathPenalty.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — corroded_noir: costs the same as REDEPLOY · sodium_lightbox: costs the same as REDEPLOY · bloom_gallery: costs the same as REDEPLOY · white_void: costs the same as REDEPLOY · splintered_web: costs the same as REDEPLOY · loading again never books the death a second time |
| World calms | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stim does not resurrect | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Death screen | `tests/browser/hud.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — dead screen respawn and pause menu actions |
| Reference values [id: progression-respawn-reference-values] | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 29809a55 — Reference values: level-gated death penalty: Lv 1-19 loses 0% Scrip, from Lv 20 on 10% Scrip rounded down, never XP · Scrip penalty: Lv 1 keeps 100 Scrip, Lv 20 keeps 90, Lv 30 keeps 90 Scrip, and the XP is unchanged |
| Die and respawn | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Scrip penalty | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Items are kept | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Meters are kept | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Merchant leans after death | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: progression-save-data-reference-values] | `tests/browser/saveSettings.browser.test.ts`, `tests/unit/game/perSlotSave.test.ts`, `tests/unit/rulebook/progression.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Checked slot isolation, legacy saves, story and settings persistence, save validation and round trips. |
| Save round trip | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Broken save is ignored | `tests/unit/rulebook/progression.test.ts`, `tests/unit/game/saveCopies.test.ts` | Collex-wpal | Vitest passed 2026-12-23 |
| Duplicate ids are rejected | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Load starts in the hub | `tests/unit/rulebook/progression.test.ts`, `tests/unit/sim/zoneRuns.test.ts` | Collex-wpal | Vitest passed 2026-12-23 |
| Blocked storage | `tests/unit/rulebook/progression.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: rating-compliance-gain-from-kills-and-streaks-reference-values] | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Streak raises Compliance | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Gap restarts the streak | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Window is measured from the last kill | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cap [id: rating-compliance-gain-from-kills-and-streaks-cap] | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Death resets the streak | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| First decay after five seconds | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Kill restarts the clock | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Floor [id: rating-compliance-decay-floor] | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Decay does not touch the streak | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: rating-what-compliance-does-reference-values] | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Loot multiplier | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Elites ignore it | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Damage is unchanged | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Presentation reads the store | `tests/unit/hud/combatHudFeed.test.ts`, `tests/unit/game/audioMix.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Compliance 50 reaches the HUD as 50 and the audio mix as 0.5. |
| Reference values [id: rating-friction-sources-reference-values] | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Shooting a camera | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stillness under attack | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Moving resets the stillness count | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Far packs do not count | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Empty sector exit | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Killing one enemy avoids it | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cap [id: rating-friction-sources-cap] | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Death keeps Friction | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Time does not heal | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Save keeps both meters | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Redactions are not a payment | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: rating-what-friction-does-reference-values] | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Friction increases eligible Artifact drops | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 781e7313 — Level 25+ unlocks tier 6 with Friction boost: 20000 tier rolls at level 25 and Friction 100 give about 20 Artifact (tier 6) |
| Elites appear | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Tier 6 weight is linear | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 781e7313 — Tier 6 weight is linear in Friction at level 25: Friction 25 and 50 give 0.00055 and 0.0007 |
| Redaction amounts | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reference values [id: rating-interface-decay-labels-reference-values] | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Labels leak | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Boundaries | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Slip at 0.35 | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Clamp and garbage | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Marks at high decay | `tests/unit/rulebook/rating.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Reduced motion [id: rating-interface-decay-labels-reduced-motion] | `tests/browser/hudPolish.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 29809a55 — reduced motion stops label jitter immediately at high and mid decay |
| Zero at the start | `tests/browser/hud.browser.test.ts` and `tests/unit/game/hudFrame.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — meter percentages follow the store and match their fills · is zero at the start, grows with Friction and never passes one |
| Monotonic in Friction | `tests/unit/game/hudFrame.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — Friction in quarter steps is monotone at fixed story progress |
| Bounded | `tests/unit/game/hudFrame.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — is zero at the start, grows with Friction and never passes one |
| Store is the only channel | `tests/browser/hud.browser.test.ts`, `tests/unit/game/hudFrame.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Changing decay on the isolated HUD store changes the rendered labels. |
| Meter values | `tests/browser/hud.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — meter percentages follow the store and match their fills |
| Float on gain | `tests/unit/engine/labelsZeroAlloc.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 29809a55 — compliance +2 and friction +8 project signed labels with distinct styles |
| Float on friction | `tests/unit/engine/labelsZeroAlloc.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 29809a55 — compliance +2 and friction +8 project signed labels with distinct styles |
| Text equals fill | `tests/browser/hud.browser.test.ts` | Collex-gad | Vitest passed 2026-12-22 at 7a54b7d4 — meter percentages follow the store and match their fills |
| Class timings before attack speed | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Starter weapon timings | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Streak speeds attacks up | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Halberd timing | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Baton timing | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Attack speed affix shortens phases | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cannot start while rolling | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Aim direction is fixed at the start | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Arcs, ranges and multipliers | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Holding attack chains | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pause breaks the chain | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Window keeps the chain | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Finisher is stronger | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Hit test | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Push by resistance | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Halberd cleaves a group | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Streak needs a hit | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Streak colour follows the chain | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Third attack is a full circle | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Props break | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Debt per swing | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Detonation on the ninth hit | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Debt scales with crowd size | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Detonation damage | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Detonation staggers | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Respawn clears the debt | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pellet spread | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Point blank damage | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Nine pellets per shot | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Short range | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Knockback into a wall | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Armour counts once per shot | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pellets crit alone | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Ramp values | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Stillness raises damage | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cap at 240 steps | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Moving resets | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Pierce hits two | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Range | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Prop-Tool swings like a baton | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| No exotic from plain tier 1 drops | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Exotic weight | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Splatter stat shows in paint | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Unarmed damage | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Class changes with the weapon | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Swap during the wind-up | `tests/unit/rulebook/weapons.test.ts` | Collex-gad.3.2 | Vitest passed 2026-12-23 |
| Unarmed floor | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Swap needs the item | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Lens effects | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Sodium paints amber on a crit kill | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Non-crit kill stays crimson | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Shearing triple hit | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cyan beats bleach | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Bleach raises Compliance | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Cue effects | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Missed Mark freezes | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Boss is immune to Missed Mark | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Austerity arms after five fast kills | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Six kills do not arm twice | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Blackout leaves a void | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Decoy lifetime | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Decoy draws aggro | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Out of range ignores the decoy | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
| Two dodges, two decoys | `tests/unit/rulebook/weapons.test.ts` | Collex-gad | Vitest passed 2026-12-22 |
