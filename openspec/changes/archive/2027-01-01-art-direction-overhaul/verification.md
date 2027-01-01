# Verification

One row per scenario. Rows of the other capabilities are added by the tasks that build them.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Over budget | `tests/unit/engine/adaptiveResolution.test.ts`, `tests/unit/actors/meshBar.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Class mapping | `tests/unit/actors/meshBar.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Boss budget is one number | `tests/unit/actors/meshBar.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Edge on the largest level | `tests/unit/view/paint/paintLayer.test.ts`, `tests/browser/floorPaint.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Rim and middle | `tests/browser/floorPaint.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Drying | `tests/unit/view/paint/paintLayer.test.ts`, `tests/browser/floorPaint.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Thirty kills | `tests/unit/view/paint/paintLayer.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Interactive at once | `tests/browser/hudMotion.browser.test.ts`: "opening the inventory is visible and focusable immediately, even while animating" | Collex-xohe.13 | Passed 2026-12-30. |
| Rapid toggling | `tests/browser/kineticUi.browser.test.ts`: "Rapid dialog toggle ends prior movements" | Collex-xohe.13 | Passed 2026-12-30. |
| Test mode | `tests/browser/menuMotion.browser.test.ts`: "test mode: every menu is complete in its first frame and nothing moves" | Collex-xohe.13 | Passed 2026-12-30. |
| Setting on | `tests/browser/hudMotion.browser.test.ts`: "reduced motion starts no animation" | Collex-xohe.13 | Passed 2026-12-30. |
| Screen motion off | `tests/browser/screenMotion.browser.test.ts`: "the reduced-motion setting turns it off for opening and closing" | Collex-xohe.13 | Passed 2026-12-30. |
| Menu opens | `tests/browser/screenMotion.browser.test.ts`: "a menu comes in within 200 ms and is focusable from the first frame"; the edges `tests/browser/menuMotion.browser.test.ts`: "a panel comes from the edge it belongs to: a station from the right, the bag from the dock below" | Collex-xohe.13 | Passed 2026-12-30. |
| Title screen | `tests/browser/screenMotion.browser.test.ts`: "the title screen keeps its own entrance and only closes with the shared motion" | Collex-xohe.13 | Passed 2026-12-30. |
| Other style | `tests/browser/screenMotion.browser.test.ts`: "another style replaces the motion of every panel, and nothing travels" | Collex-xohe.13 | Passed 2026-12-30. |
| Style from the address | `tests/browser/screenMotion.browser.test.ts`: "the address can try a style; unknown names keep the default" | Collex-xohe.13 | Passed 2026-12-30. |
| Menu closes | `tests/browser/screenMotion.browser.test.ts`: "a closing menu is closed at once, goes back without pointer input and is then gone" | Collex-xohe.13 | Passed 2026-12-30. |
| Reopened while closing | `tests/browser/screenMotion.browser.test.ts`: "reopening while it closes shows the menu at once with only the opening motion" | Collex-xohe.13 | Passed 2026-12-30. |
| Selecting another item | `tests/browser/menuMotion.browser.test.ts`: "another item in the bag: its values count, its card cross-fades, the rest of the panel stands still", "the selection mark travels from the old item to the new one and the state is right at once" | Collex-xohe.13 | Passed 2026-12-30. Frames: `review/2026-12-30/menus-after/bag-select.jpg`. |
| Quick keys | `tests/browser/menuMotion.browser.test.ts`: "one panel closed and another opened within 100 ms: the second is usable at once, nothing of the first remains" | Collex-xohe.13 | Passed 2026-12-30. |
| Reduced motion | `tests/browser/menuMotion.browser.test.ts`: "the setting: every menu is complete in its first frame and nothing moves", "test mode: every menu is complete in its first frame and nothing moves" | Collex-xohe.13 | Passed 2026-12-30, seven menus each. |
| Proportions of every walking figure | `tests/unit/actors/leanProportions.test.ts`, `tests/browser/minorFigures.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Surfaces of a body | `tests/unit/actors/minorFigureFiles.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Cost of a crowd | `tests/browser/minorFigures.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Sector I has bodies | `tests/unit/actors/minorFigureFiles.test.ts`, `tests/browser/enemyKits.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| The finale has bodies | `tests/unit/actors/minorFigureFiles.test.ts`: "The finale has bodies: each role that stands there has one that no Sector uses", `tests/browser/enemyKits.browser.test.ts`: "in the finale a standin is a court_standin" and the rows of the other two roles | Collex-xohe | Passed 2026-12-30 |
| Hard heads and wide shoulders | `tests/unit/view/figures/figureEdge.test.ts`: "Hard heads and wide shoulders", one row for each body on two legs | Collex-xohe | Passed 2026-12-30 |
| Outlines differ | `tests/browser/glyphRaster.browser.test.ts`, `tests/browser/minorFigures.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Ready to strike | `tests/unit/actors/stance/stance.test.ts`: "Ready to strike", one row for each role, "the runner goes with its back almost level and its hands behind it", "the enforcer never bobs its head, and one arm drags" | Collex-xohe | Passed 2026-12-30 |
| It stands alert | `tests/unit/actors/stance/motion.test.ts`: "goes from one guard into the other, and is nearly still between", each rhythm with each role | Collex-xohe | Passed 2026-12-30 |
| Feet stay on the floor | `tests/unit/actors/stance/stance.test.ts`: "Feet stay on the floor", one row for each role. `tests/unit/actors/stance/motion.test.ts`: "no foot scrapes at any speed". `tests/browser/actorReview.browser.test.ts`: "keeps its feet and has its clips" | Collex-xohe | Passed 2026-12-30. The Sector IV stand-in measured 0.026 m of planted-foot travel against a 0.045 m limit. The Sector II enforcer measured 0.008 m against 0.062 m. |
| A wind-up is seen from the game camera | `tests/unit/actors/stance/stance.test.ts`: "A wind-up is seen from the game camera", two rows for each role. GPU strips in `review/2026-12-30/stance` show 12 frames per row: first attack, second attack, locomotion and idle. | Collex-xohe | Passed 2026-12-30 |
| Nothing waves or dances | `tests/unit/actors/stance/stance.test.ts`: "Nothing waves or dances", two rows for each role and "aims its raised claws at the player" for stand-in and runner | Collex-xohe | Passed 2026-12-30 |
| The heretic watches | `tests/unit/actors/stance/stance.test.ts`: "its head is on the player at once, its body follows late" | Collex-xohe | Passed 2026-12-30 |
| The drone hangs and jerks | `tests/unit/actors/stance/droneStance.test.ts`: "it holds dead still most of the time and corrects in one jerk"; its own parts keep moving: `tests/browser/enemyKits.browser.test.ts`: "moves its parts with the time, holds still while frozen and falls when dead" | Collex-xohe | Passed 2026-12-30 |
| Menace without twitches | `tests/unit/actors/stance/stance.test.ts`: "Menace without twitches", one row for each role; `tests/unit/actors/stance/droneStance.test.ts`: "reduced motion: no twitch, the wind-up stays readable" | Collex-xohe | Passed 2026-12-30 |
| Two attacks of one role | `tests/unit/actors/stance/motion.test.ts`: "Two attacks of one role", two rows for each role | Collex-xohe | Passed 2026-12-30 |
| The body moves in turn | `tests/unit/actors/stance/motion.test.ts`: "The body moves in turn", three rows for each role | Collex-xohe | Passed 2026-12-30 |
| A rhythm for each Sector | `tests/unit/actors/stance/motion.test.ts`: "A rhythm for each Sector", each rhythm with each role | Collex-xohe | Passed 2026-12-30. At 1080p ultra, three paired GPU runs with 50 extra enemies measured median fight frame times of 7.2 → 8.5 ms in Corroded Noir and 6.6 → 7.9 ms in White Void. Draw counts held at 121 and 95. Raw runs are in `review/2026-12-30/stance/frame-time.txt`. |
| Layers on top | `tests/unit/actors/stance/motion.test.ts`: "what another layer adds is gone in the next frame", one row for each role | Collex-xohe | Passed 2026-12-30 |
| A blow pushes the way it goes | `tests/unit/actors/reactions/hits.test.ts`: "A blow pushes the way it goes" across all four roles and directions | Collex-xohe | Passed 2026-12-30 |
| Hard at once, then it settles | `tests/unit/actors/reactions/hits.test.ts`: "Hard at once, then it settles", enforcer plate jolt and stagger step | Collex-xohe | Passed 2026-12-30 |
| Quick hits add up | `tests/unit/actors/reactions/hits.test.ts`: "Quick hits add up", 14 rapid hits across all four roles | Collex-xohe | Passed 2026-12-30 |
| A death shows the blow | `tests/unit/actors/reactions/deaths.test.ts`: "A death shows the blow", wall stop; `tests/unit/actors/reactions/wreck.test.ts`: leg-by-leg drone crash | Collex-xohe | Passed 2026-12-30 |
| A body stops dead | `tests/unit/actors/reactions/deaths.test.ts`: "A body stops dead", pool reset and determinism; `tests/unit/actors/reactions/wreck.test.ts`: floor rest | Collex-xohe | Passed 2026-12-30 |
| An entrance costs no time | `tests/unit/actors/reactions/deaths.test.ts`: "An entrance costs no time", rise, drop, wind-up cut and reduced motion | Collex-xohe | Passed 2026-12-30 |
| Calm reactions | `tests/unit/actors/reactions/hits.test.ts`, `tests/unit/actors/reactions/deaths.test.ts`, `tests/unit/actors/reactions/wreck.test.ts`: reduced motion | Collex-xohe | Passed 2026-12-30 |
| A strip trails and swings through | `tests/unit/actors/secondary/lag.test.ts`: run/stop overshoot, turn whip, 30/60/144 fps stability, clamp and jump reset | Collex-xohe | Passed 2026-12-30 |
| Parts of a body are weighed | `tests/unit/actors/secondary/weights.test.ts`: strips, spines, wrist claws vs blades, multi-piece tails, drone legs, baked `_sway` | Collex-xohe | Passed 2026-12-30 |
| Calm strips | `tests/unit/actors/secondary/lag.test.ts`: "do not move with reduced motion, nor far away" | Collex-xohe | Passed 2026-12-30 |
| Sixty enemies stay in budget | `tests/unit/actors/reactions/budget.test.ts`: 60 enemies in full detail, each struck every 0.7 s, under 0.3 ms, and nothing left on the heap; `tests/unit/actors/reactions/spring.test.ts`: exact spring stability | Collex-xohe | Passed 2026-12-30: median 0.21 ms on this computer, 0.04 ms while nobody is struck |
| A reacting enemy keeps its size | `tests/unit/view/crowdAnimLod.test.ts`: "A reacting enemy keeps its size" | Collex-xohe | Passed 2026-12-30 |
| Each named enemy shows its kit | `tests/browser/enemyKits.browser.test.ts`: "a runner is a noir_runner, in every zone" and the rows of all Sectors | Collex-xohe | Passed 2026-12-30 |
| Sector II archetype decides | `tests/browser/enemyKits.browser.test.ts`: "in Sector II the simulation names the enemy: a large Proxy Frame is a brute" | Collex-xohe | Passed 2026-12-30 |
| One name, two roles | `tests/unit/actors/trooperBodies.test.ts`, `tests/browser/enemyKits.browser.test.ts`: "in sodium_lightbox a trooper named foundry_smelter wears a foundry_hand, the caster keeps the name" and the same for Sector III | Collex-xohe | Passed 2026-12-30 |
| Kits come and go with the zone | `tests/browser/enemyKits.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Kit file missing | `tests/browser/enemyKits.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| White Zones | `tests/unit/level/surfaceHarmony.test.ts`, `tests/unit/view/kitLook.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Every Zone has a palette | `tests/unit/level/surfaceHarmony.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Hues of a Zone | `tests/unit/level/surfaceHarmony.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Warning on a neon floor | `tests/browser/neonFloor.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Body of a person | `tests/unit/actors/people.test.ts`: "one drawing: at most 3,500 triangles, one material and no texture", "has at least five surfaces, and one light" | Collex-xohe | Passed 2026-12-30, 11 bodies: 2,548 to 3,496 triangles |
| Crew told apart from above | `tests/browser/crewOutlines.browser.test.ts` | Collex-xohe | Passed 2026-12-30: 15 pairs from four sides, each differs by 0.25 to 0.62 of the joint area |
| Cost of the crew | `tests/unit/engine/hubBatchPerf.test.ts`: "hubNpcView renders 7 people with their lamps and 3 beacons in 2 draw calls total" | Collex-xohe | Passed 2026-12-30 |
| Who works where | `tests/unit/actors/people.test.ts`: "each post is held by the person the story puts there" | Collex-xohe | Passed 2026-12-30 |
| Whole person in view | `tests/unit/level/operatorSight.test.ts`: "the camera sees the whole person" | Collex-xohe | Passed 2026-12-30, 15 posts; with the lamps at their old places five posts are not in full view |
| Post stays lit | `tests/unit/level/operatorSight.test.ts`: "a lamp still lights the post" | Collex-xohe | Passed 2026-12-30 |
| Free walk | `tests/unit/level/operatorSight.test.ts`: "no lamp stands in the way of the crew" | Collex-xohe | Passed 2026-12-30 |
| Joints move | `tests/browser/outpostOperators.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Work and rest | `tests/unit/view/operatorMotion.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Different start | `tests/unit/view/operatorMotion.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Work fits the station | `tests/unit/view/operatorMotion.test.ts`: "Work fits the station: the four tasks move, stay small and never jump" | Collex-xohe | Passed 2026-12-30 |
| Held things stay whole | `tests/unit/actors/people.test.ts`: "hangs every corner on one joint", `tests/browser/outpostOperators.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Models in every outpost | `tests/browser/outpostStations.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Colours of the Sector | `tests/browser/outpostStations.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| One drawing for all stations | `tests/unit/view/stationAtlas.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Nothing inside the models | `tests/browser/sector3.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Staff works | `tests/browser/outpostOperators.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Files match the level | `tests/browser/lateModels.browser.test.ts`: "Files match the level, and nothing is requested later" | Collex-xohe | Passed 2026-12-30 |

Checked beyond the scenarios:

- Colours of the Sector: `tests/browser/personSurface.browser.test.ts` keeps the dyed cloth finite. The software renderer does not show the fault it guards against (white glare on the people of Outposts II to V); that was seen and cured on the graphics card, `review/2026-12-30/people/after2` against `after3`.
- REVIEW jumps `people-outpost-one` to `-five`: `tests/unit/game/reviewPeople.test.ts` Passed 2026-12-30. Pictures: `review/2026-12-30/people/before` and `after3`.
- Talks at the stations, on the graphics card after the lamps moved: `review/2026-12-30/people/talk`, 10 talks and the dialogue room, looked at 2026-12-30.
- Over budget, Class mapping, Boss budget is one number: `tests/unit/actors/meshBar.test.ts` Passed 2026-12-30
| Colours of a body | `tests/unit/view/figures/figurePalette.test.ts`: "Colours of a body" for all 28 enemy bodies | Collex-xohe.17 | Passed 2026-12-30 on the vertex colours; to be repeated with the textures |
| Main palette | `tests/unit/level/mainPalette.test.ts`: "holds the colours of every Zone and no other" | Collex-xohe.17 | Passed 2026-12-30 |
| No brown floor | `tests/unit/level/mainPalette.test.ts`: "No brown floor" | Collex-xohe.17 | Passed 2026-12-30 |
| Own light on near-black floors | `tests/unit/level/keyLight.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Ruby light | `tests/unit/level/keyLight.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Other tilesets are unchanged | `tests/unit/level/keyLight.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Saturation of an object | `tests/unit/level/objectColours.test.ts`: every drawn object in each of its Zones | Collex-xohe | Passed 2026-12-30, 78 files; without the Zone colours 51 cases are over the limit |
| Wear has the colour of the Zone | `tests/unit/level/coldMaterial.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Wood stays in Sector II | `tests/unit/level/coldMaterial.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Worn edges | `tests/unit/level/objectGrain.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Regular play | `tests/unit/engine/grade.test.ts`: "Regular play: no colour filter"; before and after in `review/2026-12-30/palette/filter-before-after.jpg` | Collex-xohe.17 | Passed 2026-12-30 |
| Normal hit | `tests/unit/engine/hitSquash.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Maps of the suits | `tests/unit/engine/crewDetail.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Far people cost less | `tests/unit/engine/crewDetail.test.ts` | Collex-xohe | Passed 2026-12-30 |
| The crew works while it stands | `tests/unit/actors/crewMotion.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Grain per material | `tests/unit/level/objectGrain.test.ts`: a kind each for paint, bare metal, concrete and rubber, none for glass and for lamps in any model file | Collex-xohe | Passed 2026-12-30; lamps had a grain until this test, fixed in `objectGrain.ts` |
| Killing blow | `tests/unit/actors/killingBlow.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Heads turn to the player | `tests/unit/actors/crewMotion.test.ts`: turns to a near player, not behind, back when the player is gone | Collex-xohe | Passed 2026-12-30 |
| Loose ends follow late | `tests/unit/actors/crewMotion.test.ts`: lag, swing past rest, never past half a radian, rest | Collex-xohe | Passed 2026-12-30 |
| Zones keep their own look | `tests/browser/surfaceWear.browser.test.ts`: the mean colour of floor and wall of each Zone within 0.01 OKLab of build 131, no two Zones closer by a tenth | Collex-xohe | Passed 2026-12-30 |

## 1 January 2027 — visual comparison

Paths in the table are relative to review/2026-12-30. Numbers refer to the owner's style-refs as indexed in the design and MOOD.md. The captures are historical pairs from the respective work sessions. They show the scope of each change, including the remaining shortcomings.

[Visual comparison](comparison.md)

The full and crowd files cover five roles per Sector and three in the finale. The two quadrupeds retain their own skeletons. Missing files still use the recovery chassis required by named-enemy-kits. The seated witness reuses a warmed kit. The crowd draw check compares 60 instances against one in tests/browser/minorFigures.browser.test.ts. Stance tests measure planted feet and outline reach. The walking clip limitation at slow stroll speeds remains recorded in design.md.

## Surface completion

The table now derives from all 25 Sector roles and all three court roles. The test explicitly includes wet_room_finale and requires the complete roster. It initially found the three plain court bodies and the Stalker, Sentinel and Warden. All six full bodies have 1024 px maps from figure_bake.py. The court uses the ceramic layer explicitly. Crowd files remain untextured, use the neutral corner in a shared draw and stay at or below 700 triangles. See tests/unit/view/figures/figureSkins.test.ts, tests/browser/figureSkins.browser.test.ts, enemyKits.browser.test.ts and minorFigures.browser.test.ts.

The initial pass was checked on 146 browser cases in a fresh Vite process. A process started before the files were created had a stale public asset list and failed to decode the newly added maps. The final ceramic pass and two boss bakes were followed by 199 passing unit cases and five conditional skips. The largest affected download including bosses is 9,267,016 bytes on Forge. Triptych uses 9,222,691 bytes and the finale 6,534,896 bytes. Pictures are in review/2027-01-01/figures/.

### Release check on 1 January 2027

`npm run verify` passed on `c0eeef8c1`. There were 9,940 unit, 1,967 Chromium and 110 end-to-end passes, with 13 unit and 103 browser cases skipped. The trace check covered 326 rows with no gaps. The deployed models match the build in the Dreadnought and court stand-in samples.
