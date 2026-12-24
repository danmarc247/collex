# Quality Gates (G01–G14)

Apply gates proportionally to change scope; full acceptance verification runs at integration boundaries. Every applicable gate records one explicit outcome: **Passed**, **Failed**, **Blocked**, **Skipped with justification**, or **Not applicable**. Never treat an unexecuted mandatory gate as passed.

| Gate | Validation | Command / Tool |
|---|---|---|
| **G01** | OpenSpec structural validity | `npx openspec validate --all` |
| **G02** | Requirement & design coherence | OpenSpec review (`proposal.md`, `specs/`, `design.md`) |
| **G03** | Execution graph integrity (no cycles/duplicates) | `node scripts/spec-beads-bridge.ts import <change> --dry-run` |
| **G04** | Source impact analysis | `analyze-impact` (`npm run architecture:check` + caller check) |
| **G05** | Task ownership & shared workspace | `npx bd update <id> --claim` and check file ownership on `main` |
| **G06** | Relevant implementation tests | `npm test` (Vitest unit & workflow tests) |
| **G07** | Type checking & linting | `npm run typecheck && npm run lint` |
| **G08** | Architectural dependency validation | `npm run architecture:check` (`dependency-cruiser`, then the file size limits of `scripts/file-size-check.ts`) |
| **G09** | Independent two-stage code review | `review-change` (+ optional `plannotator`) |
| **G10** | Browser acceptance tests | `npm run test:browser && npm run test:e2e` |
| **G11** | Scenario-to-test traceability | `npm run spec:trace` (`scripts/spec-trace-check.ts`) |
| **G12** | Integrated branch verification | Full `npm run verify` on integrated tree |
| **G13** | OpenSpec acceptance reconciliation | `node scripts/spec-beads-bridge.ts reconcile <change>` |
| **G14** | Knowledge & handoff updates | `maintain-knowledge` (`docs/engineering/decisions/` / `basic-memory`) |

## Interim frame-rate decision

On 23 December the owner accepted 50–55 FPS for now. The owner resumed performance
work on 24 December. The WSLg runs do not establish laptop performance or resolve the separate
GPU process failure tracked in `Collex-mbmv`.

## Crowd benchmark on 23 December 2026

The [hardware benchmark](../../README.md#measuring-combat-performance) missed the mid-tier frame
budget on revision `026df2d5`. The test ran under Chromium on WSLg using WebGL 2 and an RTX 5090
at a 640 × 360 viewport. Other jobs shared the host. This diagnostic cannot establish performance
on the target integrated GPU.

| Phase | Frames | Mean FPS | Frame p95 (ms) | Worst frame (ms) | Simulation p95 (ms) | Peak draws |
|---|---:|---:|---:|---:|---:|---:|
| Before spawn | 60 | 60 | 21.1 | 22.1 | 2.4 | 82 |
| 50 additional enemies | 60 | 57 | 33.2 | 62.6 | 3.5 | 92 |
| Attacking | 150 | 49 | 42.7 | 174.4 | 3.0 | 103 |

A second capture at tick 275 used a 544 × 306 drawing buffer and recorded zero runtime faults.
The Deck Log and overlapping loot labels obscure the player (Collex-lirm). This is a stress case
for review. It is not a visual baseline.

![Tenement Row at tick 275 with the Deck Log and loot labels covering the combat area](media/tenement-crowd-026df2d5.png)

The repeat capture for Collex-lirm used the same scene, seed, viewport and tick.
Loot stays in the left column until combat ends. The subtitle clears the SIP and BLK
badges, and the two pickup totals sit beside the player. The browser test also checks
the manual Scrip prompt and the final selectable drop at 640 × 360, 1100 × 620 and
1280 × 720, at HUD scales 1 and 1.5. Visual sign-off remains with the owner.

![Tenement Row after the HUD adjustment, with the player and both status badges visible](media/tenement-crowd-lirm.png)

### Character sheet and combat verification

The unified sheet below comes from the WebGL 2 menu test on `cefce59f` at
1280 × 720. It shows the starter loadout, radar, six equipment slots and empty bag.
The lower part of the radar sits below the scroll area at this height.

![K-04 character sheet with starter gear and the stat radar](media/character-sheet-cefce59f.png)

For the [combat fixture](media/tenement-crowd-lirm.png), a new run at `3f319117`
on the same WSLg host averaged 57.3 FPS over 150 attacking frames. The p95 times
were 20.3 ms between frames, 8.1 ms on the CPU and 1.5 ms in simulation.
The worst interval reached 88.1 ms. The run recorded 103 peak draws, zero faults
and a final adaptive scale of 1. Hardware acceptance remains open.

The separate 30-enemy software check at `cefce59f` completed all 60 frames with
90 peak draws. SwiftShader CPU p95 was 9.1 ms, within the 12 ms software limit.
Its 176.5 ms frame p95 describes the software renderer only.

### Sector I draw budget

Run `VITE_GRADE_WEBGPU=1 npm run test:browser -- tests/browser/fightDraws.browser.test.ts`
to check both renderers. Chromium uses software Vulkan for this run. The ordinary suite
keeps WebGL 2 alone. These counts measure rendering work, not hardware frame rate.

With seed 7, Tenement Row, `corroded_noir` and 50 extra enemies, WebGL 2 and WebGPU
both peaked at 113 calls and 287,354 triangles on mid quality across ticks 65–220.
The low samples at ticks 65, 161 and 216 reached 109 calls and 180,242 triangles.
The limits are 135 calls and 500,000 triangles on mid and 150 calls and 200,000
triangles on low. The test observes the batched wall outline and the live boss mesh
during rendering, rejects backend fallback and waits for submitted WebGPU work.

[Wall visibility](wall-visibility.md) describes how walls show what they cover.

### Combat label uploads

In the same seed 7 fight, Chromium with SwiftShader rendered all 150 attack frames
without runtime faults in both builds. Sharing identical active labels reduced
512 × 128 canvas readbacks from 86 to 38 and texture layers uploaded from 75 to 34.
At four bytes per pixel, that saves 12 MiB of readbacks and 10.25 MiB of uploads
during the attack. The fixed texture allocation is unchanged.

The [WebGL label test](../../tests/browser/worldText.browser.test.ts) compares every
pixel of two shared hits with independently rendered labels and checks replacement
of one hit with a different style. The full fight captures varied between runs.
The hardware retry lost its graphics device, so these counts establish no FPS gain.

### Enemy lifetime and spawn checks

A seed 11 simulation visited Tenement and returned to the hub 20 times without
destroying the world. The hub contained zero enemies but retained 174 combat
records after one trip and 3,480 after 20. With cleanup on removal of the
Enemy trait, the count returned to zero after each sampled return. The
[lifetime tests](../../tests/unit/sim/enemyLifetime.test.ts) cover direct
destruction, trait removal and repeated travel. Each game creates a fresh
world and destroys it at teardown. Reusing a world after Koota resets its
subscriptions would require registering the cleanup callbacks again.

On the reference map, eight of 64 elite enforcers had affixes at seed 11
with a level-30 player. Over 60 initialization checks without spawns, position reads
fell from 480 to zero. The median of 11 runs of 10,000 checks fell from
23.75 ms to 7.01 ms. This measures initialization alone. The
[spawn regression](../../tests/unit/sim/enemyLiveScalingAffixes.test.ts)
also moves two existing enemies and checks that a new arrival uses the updated
positions for cluster limits.

### Enemy animation work

The four enemy rigs now bind 46 tracks for Idle, down from 82 after the earlier
scale optimization. The [pose tests](../../tests/browser/enemyChassis.browser.test.ts)
compare every skinned joint and attachment across 50 frames of idle, spawn, run
and hit transitions. The player keeps its original control tracks.

The WSLg RTX 5090 retry with both optimizations averaged 60 FPS before spawning,
54 FPS with 50 extra enemies and 49 FPS while attacking. Attack frame p95 was
35.7 ms and the worst frame took 163 ms. Peak draws remained at 103. The 60 FPS
combat target remains open. Concurrent workloads varied across runs.

### First combat burst on 23 December 2026

A Chromium trace showed a 59 ms GPU raster flush on the first kill burst.
The [floor paint layer](../../src/game/view/level/paint/paintLayer.ts) now requests a
readback-friendly 2D context before any splats. The canvas still uploads once per
dirty frame. No renderer flags or quality settings changed.

On WSLg with an RTX 5090, WebGL 2, mid quality and 640 × 360, the seed 7
[Tenement crowd fixture](../../tests/e2e/crowd-performance.spec.ts) ran 150 attack
frames after 65 warm-up frames and 60 crowd frames. Each probe used a fresh Chromium
process. Worst frames on `649f715c` took 86.8 and 93.4 ms. With only the paint
change they took 42.9, 41.8 and 39.3 ms. Peak draws remained at 103. All three
runs completed without a device loss. Frame p95 still ranged from 20.0 to 20.3 ms,
above the 16.7 ms target. These measurements do not establish hardware WebGPU
performance or acceptance on the reference laptop.

## Kill streak and frame pacing on 23 December 2026

On `6041fbd2`, a Chromium performance trace of the same Tenement fixture
showed GSAP forcing layout of 90 dirty objects when the streak first appeared.
With the pulse change in `07c4d8fa` the trace contained no script-forced layout.
The attack callback fell from 32.1 to 26.5 ms in those two traces. Chromium
still laid out the counters after the callback. The [live pulse test](../../tests/browser/kineticUi.browser.test.ts)
and [reduced-motion test](../../tests/browser/reducedMotion.browser.test.ts)
guard against reading computed styles to start a fresh pulse.

Untraced measurements used three fresh processes per build on the same host
and settings as the floor paint probe. Each reached 103 peak draws.

| Build | Mean interval (ms) | Frame p95 (ms) | Worst frame (ms) | Worst simulation step (ms) |
| --- | --- | --- | --- | --- |
| `6041fbd2` | 17.22–17.23 | 22.7–23.0 | 42.5–45.2 | 6.2–6.7 |
| `a67246e8` with the pulse change, before the disposal hook | 17.21–17.24 | 21.8–23.8 | 39.8–49.0 | 6.4–8.3 |

Both builds averaged roughly 58 FPS. Neither met the 60 FPS, 33 ms hitch or
4 ms simulation targets. A separate CPU profile attributed about 7.5 ms
of the expensive attack callback to spawning world text. Some gaps above
33 ms followed callbacks under 8 ms. The callback alone cannot explain them.

### Combat label readback

The seed 7 crowd produced 38 distinct rasterizations in 150 attack frames.
Reading just the painted bounds reduced canvas readback from 9,961,472 to
2,461,952 bytes. The GPU still receives full texture layers. In a separate
Chromium test, 15 alternating runs of four passes over these labels took a
median of 19.0 ms for full reads and 8.6 ms for cropped reads. The
[pixel test](../../tests/browser/worldText.browser.test.ts) compares the
entire reconstructed layer with its canvas after every replacement.

Preparing font faces during loading reduced first-burst measurement time.
Instrumented canvas calls during the 12-label burst took 6.8 ms originally,
6.1 ms with cropping alone and 3.4 ms with both changes. These are individual
runs. The final run still had a 43.2 ms frame, above the hitch limit.

### Chassis modifiers during crowd attacks

Damage and discharge handlers now share one immutable modifier set per world.
They read the live character level on every hit because an earlier kill in the
same swing can unlock a perk. The [live profile test](../../tests/unit/sim/chassisProfilesLive.test.ts)
covers level changes, chassis swaps, stat refreshes and world isolation.

In a seed 7 Tenement simulation, 100,000 reads of the Vanguard profile took
12.7, 29.0 and 45.8 ms at levels 1, 6 and 16. With reuse the medians were
2.6, 2.8 and 2.7 ms across 13 runs per level. This measures the accessor alone.
Event and state comparisons matched across 60 seeded fights and 15 campaign zones.

Three fresh WebGL 2 processes at `3fd078ed` repeated the seed 7 crowd
probe at 640 × 360 with a 544 × 306 drawing buffer. Frame intervals averaged
17.11–17.23 ms (58.0–58.4 FPS), p95 was 19.9–22.3 ms and the slowest frames
took 38.1–46.5 ms. Simulation p95 was 1.4–1.5 ms, peaking at 6.4–6.9 ms.
All three runs exceeded both the 33 ms frame and 4 ms simulation limits.

## Intermittent device loss on 23 December 2026

On WSLg, Chromium using ANGLE OpenGL over Mesa D3D12 on an RTX 5090 sometimes
lost the WebGL 2 context shortly after entering the hub. To reproduce, start a
fresh headed Chromium process with GPU logging, open
`/?test=1&seed=7&scene=hub&forceWebGL=1&quality=mid` at 640 × 360, wait for
`window.__game.ready`, then await 60 individual `window.__game.frame()` calls.
Repeat in a new page. Check for `webglcontextlost` and Chromium GPU process
exit code 512. The failure appeared before any inventory interaction.

On `b6e57003`, both Tenement controls completed. With Chromium’s shader disk
cache disabled, the first hub page completed and the second lost its context.
Six pairs of standalone WebGL 2 canvases completed the same number of frames.
The cause remains open in `Collex-mbmv`. A successful software-rendered run
does not clear the hardware release gate.

On `dabb25f0`, two repetitions of the 50-enemy Tenement attack probe in
the same browser averaged 17.22 and 16.89 ms per frame. Their p95 intervals
were 20.9 and 20.2 ms, with 103 peak draws and no game faults. A third page
lost its device before the benchmark. This also happens outside the hub.

## Attack warnings on 23 December 2026

The [before and after captures](combat-warnings.md) compare the Drafting
Drone’s firing cone and the Arbiter’s eight lanes. The Chromium fixture
checks both the warning and a point outside the attack. Owner playtesting
is still required.

## WSLg graphics freezes on 23 December 2026

The WSLg device loss (`Collex-mbmv`) is a freeze in the graphics stack below the browser. The
game does not cause it.

- A page without the game, which only clears a 544 × 306 WebGL 2 canvas, froze in 1 of 12
  Chromium launches. Several game runs froze before the page had loaded.
- Chromium's GPU watchdog ends the frozen GPU process. That is exit code 512 and the "device
  lost" message. With `--disable-gpu-watchdog` the process stayed frozen for over eight minutes
  with the GPU idle.
- Three crash dumps show the GPU main thread waiting at the same place in Mesa 26.2.4
  (`libgallium` offsets `6e76ed`, `102d169`, `102d57c`, `1032cd4`). `GALLIUM_THREAD=0` did not help.
- Brave on Windows, same RTX 5090 and same build, loaded the game 21 times in 6 launches on
  WebGL 2 (Direct3D 11) and WebGPU without a loss. About every second WSLg run of three loads failed.

With seed 7 and 50 extra enemies at `08444c80`, while other jobs used the CPU, the display p95 on
Windows was 16.8 to 18.6 ms in all twelve Tenement fights. Two of six hub fights reached 33.3 ms.
`bench()` reported 20 to 24 ms for the Tenement fights, because it timed from the end of one frame's script work to the end of the next.
It now uses the display time of each frame, so earlier `frameMs` p95 values are too high.

Open: the first kill burst (attack frame 16) can still drop one to seven frames. A CPU profile
shows the combat labels of `labelRaster.ts`, all drawn in that one frame, as the largest single
part. On WSLg, redrawing HTML HUD layers adds 20 to 40 ms GPU flushes to the same frames.

## Finale rewards on 23 December 2026

The [Chromium fixture](../../tests/browser/finaleRewards.browser.test.ts) isolates the
HUD and WebGL 2 text layer against a plain background. It places three legendary
drops at the same point after the closing conversation. Previously the three
buttons covered one another and one orange banner sampled the victory texture.
The corrected view shows one counted rarity announcement above the victory banner and three distinct pickup targets.

| Viewport | Before | After |
|---|---|---|
| 640 × 360 | ![Overlapping compact rewards](media/finale-rewards-640-before.png) | ![Three compact pickup targets](media/decisions/rewards-640.png) |
| 1280 × 720 | ![Overlapping rewards](media/finale-rewards-1280-before.png) | ![Three separated pickup targets](media/decisions/rewards-1280.png) |

To reproduce the captures, set `VITE_SHOTS` to an absolute output directory and
run `npm run test:browser -- tests/browser/finaleRewards.browser.test.ts`.
Owner decision 18 approved this layout with repeated rarity announcements combined.

### K-04 coat simulation on 23 December 2026

The [actor test](../../tests/browser/actors.browser.test.ts) turns K-04 by 90 degrees,
translates the root and resets cloth motion. All six coat joints must retain the
same local orientations within 0.000001 radians. The first joint of the second
tail previously changed by 0.217 radians because solving the first chain overwrote
the shared hip transform. Both tails now advance before either chain updates its bones.

The WebGL 2 fixture below shows the back of the idle character after 60 updates
at (12, −8). The camera, lighting and halberd pose are fixed. Owner review is pending.

| Before | After |
|---|---|
| ![Right coat tail folding toward the left leg](media/k04-coat-before.png) | ![Both coat tails falling separately behind the legs](media/k04-coat-after.png) |

## HUD viewport scale

On 23 December 2026, the Chromium component tests measured eight HUD regions at
640×360 through 3840×2160. The white background isolates the HUD from the scene.
Auto scale follows the smaller viewport dimension. **Interface scale** overrides
the base and **Text size** multiplies it. Text stays at least 12 CSS pixels even
when the combined scale reaches 0.7. Compact HUD can also be forced manually.
Owner review of the new layout remains open.

![Compact HUD at 640×360 with six-digit balances and 99 stims](media/scale/hud-640.png)

Compare the [1080p HUD](media/scale/hud-1920.png) and [4K HUD](media/scale/hud-3840.png).
The character sheet [scrolls at 640×360](media/scale/character-640.png) and
[fits at 4K](media/scale/character-3840.png). The [4K map](media/scale/fog-3840.png)
uses a test floor with a wall separating the visible area from unexplored cells.

Recreate the five HUD sizes, two character layouts and map from the project root.

```bash
mkdir -p review/scales
VITE_SHOTS="$PWD/review/scales" npm run test:browser -- tests/browser/{hudPolish,characterScreen,minimap}.browser.test.ts
```

## Startup JavaScript on 23 December 2026

The [production bundle test](../../tests/unit/build/bundleBudget.test.ts) sums gzip bytes for the entry and its static imports. Moving particle setup into the module registry and letting the first level geometry install its BVH reduced this total from 990,561 bytes at `93ad6ad8` to 941,145 bytes. The regression limit is now 960,000 bytes.

A fresh Chromium profile at 50 Mbit/s with 12 ms emulated latency recorded 941,479 same-origin JavaScript body bytes at the flashing notice, and 1,367,818 at the character roster. The registry requests the deferred dependencies alongside the level modules after confirmation. Neither checkpoint measures the full first playable level or its five-second target.

## Finale pacing

[Survival and boss timing](finale-survival.md) records mortal runs, checkpoint retries and the separate continuous attack benchmark.

## Live gameplay regressions

Run `npm run test:browser -- liveGameplay`. The [six checks](../../tests/browser/liveGameplay.browser.test.ts)
passed on 23 December 2026 against the game at `32b20253`. They use seed 7,
the production view registry, a 320 × 180 CSS canvas and WebGL 2.

| Bead | What the running game demonstrated |
| --- | --- |
| Collex-qca0 | In Bloom Gallery an elite gained its affix and the boss triggered immunity and reinforcements below 75% health. |
| Collex-g8eb | Foundry vent and wire models tracked trap counts. Active vents drew steam, armed wires had arcs and striking a pipe exposed a coolant pool. |
| Collex-i11j | The HUD displayed all 46 lines of a synthetic conversation in order across 12 pages. Escape preserved the mandatory choice on the final page. |
| Collex-0dlg | Hiding and restoring each outline pass at the same tick changed and restored framebuffer pixels for the player, enemies and attack markers. The outline is the only wall display ([wall visibility](wall-visibility.md)). |
| Collex-hwbs | On second visits to Synaptic Cortex and Splintered Web, isolated Enforcers approached a stationary player from over 6 m to within 3 m in at most 1,500 steps. |

These checks cover gameplay and rendering. The owner still judges legibility and appearance.

## Keyboard focus during play

Run `npm run test:browser -- playFocus` for Chromium. With Playwright Firefox
installed, run `COLLEX_TEST_BROWSER=firefox npm run test:browser -- playFocus`.
Both passed on 23 December 2026. The [input checks](../../tests/browser/playFocus.browser.test.ts)
verify that Tab leaves the zoom button alone during play and Space dodges
without clicking it. In a menu, Tab and Space still focus and activate it.

Firefox can open its own menu on Shift + right-click. The game suggests R
when available. The test simulates the Shift gesture to exercise the hint,
then holds R and sends a browser right-click. The canvas receives the attack
input, cancels the context menu event and releases the button.

## Hazard placement on 23 December 2026

The [placement tests](../../tests/unit/sim/floorHazardPlacement.test.ts) check
one route search per level, clearance, all four quarters of the route, stable
room ordering and a blocked nearest room with two equidistant alternatives.
The [strike tests](../../tests/unit/sim/hazardStrikes.test.ts) cover the six
canisters and four coolant pipes, including fuses and blast limits.

A separate Node comparison against `3954937f` rebuilt the same hazards with
the old and new placement routines on seeds 1–60. All 240 serialized states
matched. The table gives median milliseconds for placement alone on seed 1
over 17 runs per version, alternating execution order. Campaign simulations
were running concurrently, so these timings describe this comparison only.

| Level | Rooms | Before | After |
| --- | ---: | ---: | ---: |
| Foundry | 1,550 | 9.51 | 2.77 |
| Stacks depth 0 | 476 | 6.53 | 1.99 |
| Stacks depth 6 | 340 | 9.98 | 3.29 |
| Stacks depth 14 | 470 | 7.95 | 3.47 |

## Low quality on 24 December 2026

Run `VITE_PLACE_BUDGETS=1 npm run test:browser -- tests/browser/placeBudgets.browser.test.ts --silent=false`.
The original probe omitted shadows. It found 11 locations over the triangle budget even with
shadows off. The revised probe calls the same renderer setup as production. All 21 locations
passed with the same limits. The maxima came from different frames.

| Measurement | Peak | Limit |
|---|---:|---:|
| Triangles, Splintered Web | 197,562 | 200,000 |
| Draw calls, Triptych Monolith | 140 | 150 |
| Texture memory | 114.1 MB | 256 MB |

The weapon rack combines its static parts by material. This cut the outpost peak from
220 calls to 121 with shadows enabled. Terrain and fixture batches skip offscreen geometry
with room for shadows. Hazard checks cover the full length of a jet or wire. Equipment
batches reuse their indices and only submit shapes present in the batch.

The shadow pass for jointed figures now follows the nearest-character limit already used
by the animation system. Low and minimal quality use box silhouettes for obscured enemy
parts and omit drone shadows consistently across plain and equipped drones. All changes
leave simulation and resolution scales intact.

### Windows hardware measurements

Brave (Chromium 159.0.8154.113) ran on Windows 11 Pro with a Ryzen 9 9950X3D and a
GeForce RTX 5090 (driver 32.0.16.2147). WebGL 2 identified the card through ANGLE
Direct3D 11. WebGPU reported NVIDIA Blackwell with `isFallbackAdapter` false. The
game reported the requested backend in each run, with zero runtime faults or device
losses on Windows. The separate WSLg comparison lost the device repeatedly.

The production builds used seed 7, a 1280 × 720 viewport and low quality (1024 × 576).
The baseline was built before the renderer changes. After 30 warm-up frames, the test
measured 150 frames at rest. In Splintered Web it then spawned 50 enemies, including
10 elites, in a two-metre radius and measured 150 frames before attacking for another
150. The table shows the last frame's triangles and the highest draw count in each
sample on WebGL 2. WebGPU differed by at most two triangles.

| Sample | Triangles before | After | Peak calls before | After |
|---|---:|---:|---:|---:|
| Outpost at rest | 90,456 | 89,018 | 96 | 101 |
| Splintered Web at rest | 251,484 | 111,924 | 102 | 97 |
| With 50 extra enemies | 372,407 | 175,429 | 122 | 118 |
| Attacking | 362,588 | 175,054 | 123 | 118 |

Attack frames on both backends averaged about 56 FPS before and after the change.
Median CPU time during attacks went from 6.3 to 6.2 ms on WebGL 2 and from 6.6 to
7.6 ms on WebGPU. The hub CPU median moved from 2.4 to 2.5 ms on WebGL 2 and
held at 2.6 ms on WebGPU. A previous run measured a WebGPU attack median of
7.1 ms before and 6.7 ms after. These runs show no consistent CPU saving.
The largest benefit was the 52% reduction in attack geometry. Spawning the crowd
still produced a 36 ms interval. The 95th percentile frame interval was 18.1 ms.

Matching WebGL 2 and WebGPU screenshots are in the local review folder
`review/2026-12-24-performance/`. The normalized pixel RMSE was 0.00065 in the
hub and 0.00104 in combat. The crew labels clear the resource panel on both backends.

Before the last adjustment to distant shadows, mid quality at 1088 × 612 internal resolution covered the hub, travel and the five
crowd fixtures in `tests/e2e/crowd-performance.spec.ts`. On both backends the highest
simulation p95 was 2.2 ms and the display p95 was 18.1 ms. The longest hub interval
was 18.6 ms. A WebGL 2 fight with plain figures reached 197.1 ms. The longest WebGPU
interval was 36 ms. The 33 ms and 4 ms worst-case limits remain open in Collex-urj3.11.

Two fresh browser processes each ran the plain WebGL 2 fight six times, alternating
builds. With the new build first, the first attack sample peaked at 126.0 ms.
With the old build first, it peaked at 161.6 ms. The other ten runs peaked at
18.5–36.0 ms. Simulation step maxima were 6.1–6.8 ms on the new build and
6.4–8.2 ms on the old build. The long delay followed launch order. Its cause is
unresolved. Profile first combat in a fresh browser separately from steady play.

### Build 113 combat profile, 24 December

Windows Brave 159 used the RTX 5090 at 1280 × 720, mid quality, with a 1088 × 612
drawing buffer. Each backend ran the hub and five Tenement fixtures with seed 7.
After 30 warm-up frames and 150 idle frames, each combat fixture added 50 enemies
including 10 elites, measured 150 frames, then attacked for another 150 frames.
All ten combat runs kept all 50 enemies through the crowd phase and reported zero
faults. The unit suite was running concurrently, so these are diagnostic samples.

A separate unminified WebGL 2 CPU profile isolated a 7.1 ms step when the debug
commands created all 50 enemies. The 5.0 ms step at attack index 16 included the
first kill, loot, XP, prop damage and enemy movement. Spawning enemies now skips
an unrelated player sheet rebuild. The check for stillness reads live enemy
columns directly instead of copying each trait.

| Backend and phase | Highest step p95 | Longest step | Longest frame |
|---|---:|---:|---:|
| WebGL 2 crowd | 2.3 ms | 6.8 ms | 35.3 ms |
| WebGL 2 attack | 2.8 ms | 5.3 ms | 36.8 ms |
| WebGPU crowd | 2.3 ms | 8.3 ms | 35.7 ms |
| WebGPU attack | 2.1 ms | 5.4 ms | 36.2 ms |

The first WebGL 2 attack sample peaked at 34.7 ms. Neither pass reproduced the
earlier 126–197 ms stall. The slowest WebGL 2 crowd step went from 8.0 to 6.8 ms
and the slowest WebGPU crowd step went from 6.6 to 8.3 ms. This pair of runs
does not establish an overall speedup. The 4 ms and 33 ms limits remain open
in Collex-urj3.11. The local screenshots, profiles and per-place measurements
are in `review/2026-12-24-performance/build113/`.

For the same five fixtures, the software WebGL 2 comparison took a snapshot
after every simulation step from spawning through the end of the fight. All
1,500 snapshots matched the version before the two simulation changes.

### Build 114 first fight, 24 December

**The stall of the first fight has a cause and is gone.** A trace of Brave 159 showed its GPU process compiling
one page-paint program (Skia Graphite, `AnalyticRRectRenderStep + SolidColor SrcOver AnalyticClip`) for 85–107 ms
while the page waited. The game code was not blocked. It happens once per browser start, when the end of the
clearance bar first cuts through a separator. The bar lies between two pixels there, because its zone is centred
by a transform. `src/game/boot/paintWarmup.ts` now paints one mark cut the same way behind the loading screen.
Traces show the program built during loading in test mode, on a normal start behind the intro and on WebGPU at 150 %
display scale. The longer first attack times above fit this cause, but those runs were not traced.

Damage numbers paint faster because their glyphs are prepared while loading: six new labels in one frame took
about 5 ms before and 1.1 ms after.

Same machine, 1280 × 720, mid quality, seed 7. The final code could only be measured while other projects kept
the processor 40–87 % busy. The run on the quieter machine used the code just before one last fix, which only
affects sessions that start with combat text off or with late fonts.

| Run | Longest frame | Longest step |
|---|---:|---:|
| Quieter machine, normal play, four places, both backends | 18.8 ms | 5.3 ms |
| Quieter machine, 50 enemies at once, two places, both backends | 18.7 ms | 5.4 ms |
| Busy machine, final code, normal play | 36.0 ms | 7.4 ms |
| Busy machine, final code, 50 enemies at once | 36.7 ms | 5.9 ms |

Every late frame in the final-code runs missed a single display refresh, about 35 ms. A paired run on the busy machine
started a fresh browser for each first fight and alternated the builds:

| Backend | Build 113, longest frame per start | Build 114, longest frame per start |
|---|---|---|
| WebGL 2 | 54, 140, 140, 36 ms | 36, 36, 36, 36 ms |
| WebGPU | 36, 36, 36, 35, on time | 36, 36, 35, 35, 36 ms |

The 4 ms step limit is still missed by the first kill in a large level and by 50 debug spawns in one step
(Collex-9l8x). A longer combat warm-up did not help the first kill and was not kept. Logs, scripts and pictures are
in the local `review/2026-12-24-performance/build114/`.
