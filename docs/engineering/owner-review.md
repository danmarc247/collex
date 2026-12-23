# Collex review · 23 December 2026

Reply with the numbers to accept, or “yes except …”. Each picture opens at full size. The questions cover appearance only unless they mention sound or motion. A still cannot demonstrate timing, audio or how a route feels to play.

## Maps, combat and panels

| # | Decision | Picture |
|---|---|---|
| 1 | Keep automatic HUD sizing at [640](media/scale/hud-640.png), [1920](media/scale/hud-1920.png) and [3840](media/scale/hud-3840.png) pixels wide? | [![HUD](media/scale/hud-640.png)](media/scale/hud-3840.png) |
| 2 | Keep the [glyph set](media/glyphs/sheet.png) with the existing Bodoni title? | [![Title](media/glyphs/title.png)](media/glyphs/sheet.png) |
| 3 | Keep the hexagonal rock edges in the Tenement chamber? | ![Chamber](media/decisions/cave.png) |
| 4 | Keep the progression from [radar](media/decisions/ui_improved_tactical_hud.png) to [local map](media/decisions/ui_improved_large_map_waypoints.png) to world atlas? | ![Atlas](media/atlas-relics.png) |
| 5 | Keep this character sheet at [640](media/scale/character-640.png), [1280](media/character-sheet-cefce59f.png) and [3840](media/scale/character-3840.png) pixels wide? | ![Character](media/scale/character-640.png) |
| 6 | Keep Outpost II’s merchant panel with repairs, restock upgrades and the working stim purchase? | ![Quartermaster](media/decisions/merchant-ii.png) |
| 7 | Keep the scrolling side panel clear of the action dock at high text scale? | ![Panel](media/station-260-after.png) |
| 8 | Keep the reduced glow on bright floors with the current warning contrast? | ![White floor](media/walls/white-outline.png) |
| 9 | Keep the clear enemy kits with metal in Sector IV? | ![Kit alternatives](media/decisions/kits.jpg) |
| 10 | Keep the open centre and protected paths through cave rooms? | ![Tenement seed 3, room 33](media/decisions/cave.png) |

## Opening and finale

| # | Decision | Picture |
|---|---|---|
| 11 | Keep the character slots and secondary backup menu? | ![Start](media/decisions/start.png) |
| 12 | Keep the class descriptions and opening choices? | ![Classes](media/decisions/class.png) |
| 13 | Keep the orbital sweep with the HUD hidden for its first three quarters? | ![Orbit](media/decisions/clean-orbit.png) |
| 14 | Keep the crew labels and first-contact guidance to Kroll and Pell? | [![Guide](media/decisions/guide.png)](media/decisions/pell.png) |
| 15 | Keep the gate labels and guidance towards the next Sector? | ![Gate labels](media/decisions/always.png) |
| 16 | Keep the terminal cursor, Skip button and typing sound? | ![Terminal](media/decisions/conversation.png) |
| 17 | Keep the compact action dock and skill bar mirror? | [![Action dock](media/decisions/ui_improved_tactical_hud.png)](media/decisions/ui_improved_skill_loadout_configurator.png) |
| 18 | Keep reward labels separated from the finale banner at [640](media/finale-rewards-640-after.png) and 1280 pixels wide? | ![Rewards](media/finale-rewards-1280-after.png) |
| 19 | Keep the three target presets above gear recalibration, with a check beside the active preset? | ![Training console](media/decisions/proving-console.png) |
| 20 | Keep K-04’s shorter walking stride after checking it in motion? [Foot measurements](../../openspec/changes/hero-k04-rebuild/verification.md) | ![K-04 walking at 2 m/s](media/decisions/walk.png) |
| 21 | Keep the six Sector IV and V floor warnings shown above their effects for an in-game playtest? | ![Warning and effect pairs](media/decisions/late-hazards.png) |
| 22 | Brighten only the reference arena to meet the exposure budget? The current mean is 44.47 against a minimum of 90. | ![Reference camera](media/decisions/reference-hero.png) |
| 23 | Keep the smoother joint bend during a dodge? [Earlier poses](media/decisions/dodge-before.png) | ![K-04 dodging at steps 3, 8 and 13](media/decisions/dodge.png) |

## Evidence

The opening, map and skill captures come from the WebGL 2 Playwright run at
`614720f0`, except for the 22 December orbital comparison. The merchant and
Tenement fixtures use `859b48a1` with the review tests. To refresh them, run
`VITE_REVIEW_SHOTS=../../docs/engineering/media/decisions npm run test:browser -- sceneReview outpostServices`.
The merchant fixture uses a funded test inventory. The cave fixture places the
camera and character at the centre of a room selected by the generator.
The kit comparison shows the 22 December alternatives. The White Void image
also shows an experimental wall outline. Question 8 concerns the glow only.
Separate play and listening checks remain open for the Foundry, flicker,
arrival motion, dialogue and late Sector sounds.

The console capture shows a player with no gear to recalibrate. The separate
[training bay capture](media/decisions/proving-bay.png) shows a halberd hit
and the damage readout. Reproduce both with
`VITE_REVIEW_SHOTS=../../docs/engineering/media/decisions npm run test:browser -- browser/hud.browser sceneReview`.
