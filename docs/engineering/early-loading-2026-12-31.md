# Early loading, 31 December 2026

Cold Windows Brave profiles, 1600 × 900, local production assets. The baseline was b8088dd68. Each build had one recorded run and two unrecorded runs. The latter alternated in reverse order while the automated browser suite was active. No network throttling. Values in milliseconds.

| Build | To title | Create click to circle opening | Create click to overlay gone |
|---|---:|---:|---:|
| Baseline, recorded | 8262 | 1418 | 2343 |
| Updated, recorded | 8218 | 1082 | 1964 |
| Updated, A | 8729 | 1071 | 1919 |
| Baseline, A | 9025 | 1422 | 2327 |
| Baseline, B | 8654 | 1459 | 2325 |
| Updated, B | 8701 | 1031 | 1892 |

Median title time was effectively unchanged (8654 to 8701 ms). The median time from starting character creation to the fully revealed corridor dropped from 2327 to 1919 ms. These include the automated confirm click and opening animation. They exclude the 2.5 seconds spent waiting on the roster. Compilation and view construction remain the biggest costs before the title. The five-second overall target is still open.

A prepared start reuses compiled views and still renders the arrival pose behind the circle. While work is active the progress estimate eases. Once work finishes the remaining arc advances uniformly, at most 2.75 points per frame at 60 Hz.

The Sector I worker forecasts the next map from Outpost-04 and the next floor during a descent. A Node check compared 45 matching keys (three Sector I zones, floors 1–3, five seeds per floor). All level hashes matched. Median direct construction took 9.14 ms and a populated cache lookup took 0.004 ms. This isolates generation. It excludes the background worker, transfer, assets and renderer, and is not an end-to-end floor transition measurement.

An isolated Chromium smoke test also loaded the compiled production worker and requested all nine combinations of the three Sector I zones and floors 1–3. All nine returned populated maps at the requested depth. The first request took 102 ms including worker startup. Subsequent requests took 8–21 ms off the game thread.

## Later maps wait for the hub

The initial runs above still fetched the rest of the sector at the title. The full Playwright run caught eight later-map textures beginning after reveal. The final change queues the remaining sector maps at the outpost after arrival, behind the next likely destination. Both new and existing character checks then passed. The measured cold title transfer fell from 24,224,012 bytes to 20,029,659 bytes, with requests falling from 716 to 684. No new level picture arrived at character creation.

Three additional final-build launches on localhost took 7.919, 9.528 and 10.208 seconds to the title. Click to fully revealed Zone 0 took 1.941, 1.981 and 1.961 seconds. The variation in pre-title time is larger than the apparent change. The download reduction is measurable, a faster title is still unproven.

## Constrained network

Six fresh Brave contexts alternated baseline and final builds with Chromium network emulation at 50 Mbit/s down, 10 Mbit/s up and 20 ms latency. The local static server sent no explicit HTTP cache policy or compression. Treat these numbers as a stress test. They do not predict hosted performance.

| Build | To title, ms | Create to overlay gone, ms |
|---|---|---|
| Baseline | 18696, 19408, 18797 | 2507, 2310, 2320 |
| Final | 18651, 18843, 17734 | 1924, 1858, 1913 |

The median click-to-reveal time fell from 2320 to 1913 ms. The median title times of 18797 and 18651 ms overlap considerably. In the second final run the first download phase took 4.52 s, unpacking 3.30 s, building the view 3.34 s and compilation through reveal 4.47 s. These stage times include any network waits encountered during that phase.

## Local light

The final lighting pass reuses probe coordinates and skips sums and half-float conversions for dark samples. Unlit but open neighbours retain their filter weights. The combined hash over every tileset's seed-7 coefficient buffers and packed textures matched before and after. The isolated Chromium light checks passed. Over 80 warmed Node builds, median time was essentially flat (7.30 and 7.34 ms). No frame-rate improvement is claimed for this change.

## Recorded effects and the first download

GitHub Pages served the entry script of 5660fbbfd with a ten-minute cache lifetime.
A fresh Brave WebGPU run on that deployment reached the title in 17.24 s. The browser
transferred no URL twice. It did fetch 257 short recordings individually, competing
with the first map for download slots.

Three alternating pairs used the same Windows Brave setup and 50 Mbit/s, 20 ms
network profile as above, this time with ten-minute HTTP caching on a local server.
Both builds used the production base path without HTTP compression. The first
download interval runs from the first-place download message to unpacking.

| Build | First download, ms | Navigation to title, ms | Create to overlay gone, ms |
|---|---|---|---|
| 5660fbbfd | 4672, 4608, 4663 | 14839, 16207, 16285 | 1914, 1939, 1872 |
| Packed effects | 3694, 3741, 3719 | 15469, 15737, 15236 | 1963, 1822, 1810 |

The median download fell by 944 ms. Title times overlapped, with a median reduction
of 738 ms. All six runs entered the corridor without browser errors. The new build
transferred two effect files, core and Sector I, with no loose Ogg requests. The
original recordings occupy the same space plus four bytes per clip. The main
remaining waits include building the view and compiling lighting and materials.

## Scene construction and shader compilation

The baseline for this pass was bcedf7ab0. Three alternating pairs of cold
Windows Brave WebGPU starts used the local production build at 1600 × 900,
50 Mbit/s down, 20 ms latency and ten-minute HTTP caching. Times are in ms.

| Build | Navigation to title | Create to overlay gone |
|---|---|---|
| Baseline | 12666, 12734, 12914 | 1879, 1880, 1619 |
| Updated | 11356, 11253, 11395 | 1628, 1890, 1890 |

The median title time fell by 1378 ms. The 11 ms difference in median time
after clicking Create is smaller than the variation between runs. All six
reached the corridor without a browser error.

A separate set of three alternating pairs used unminified builds with timing
marks around the actual work. The loader text changes on a later frame and
includes the reveal, so its intervals do not measure shader compilation alone.

| Stage | Baseline, ms | Updated, ms |
|---|---|---|
| Begin scene rehearsal to scene pass compilation | 2266, 2195, 2271 | 988, 1061, 1011 |
| Scene pass compileAsync | 1710, 1807, 1845 | 1675, 1619, 1572 |
| Post passes and wait for GPU completion | 501, 508, 519 | 498, 492, 497 |
| Image copies inside compileAsync, already counted above | 257, 290, 293 | 128, 103, 97 |

The profiler located most of the scene delay in audio synthesis and inventory
preparation. These now overlap downloads. The contour builder also reuses
corner storage. Unflipped enemy normal and mask bitmaps are ready before the
first GPU upload. Both builds requested 87 asynchronous pipelines per run,
38–39 synchronous pipelines and 205–206 shader modules. An earlier trial
skipped inventory preparation because the quality tier was set too late.
Those timings are excluded. Both the scene and inventory still compile before
the title, on tiers that support the inventory preview warm-up.

## Motion first at the reveal

The owner prefers a longer wait over hitches. The timings above precede the
additional covered frames. On a saved Outpost-04 arrival, two animation frames
under cover were insufficient. The first run had a 117 ms frame after the circle
started to open. The new path draws the actual entry pose until frame intervals
stay at or below 33 ms for 160 ms. It stops retrying after 36 draws or 850 ms,
with the GPU queue checked after the first and last draw. GPU waits are additional.
Simulation and the entry camera clock stay paused. Speculative downloads start
after the camera move, measured from the reveal.

Windows Brave WebGPU, local production build, same connection settings as above.
The arrival interval starts when the circle opens. Movement uses held directional
keys for ten seconds. These are animation frame intervals, not GPU timings.

| Route | Worst arrival, ms | Movement p99, ms | Worst movement, ms | Movement frames over 33 ms |
|---|---:|---:|---:|---:|
| New character, Zone 0 | 22.1 | 18.0 | 19.8 | 0 of 601 |
| Saved Corroded Noir floor 3 | 24.7 | 18.2 | 18.6 | 0 of 602 |
| Saved Outpost-04 A | 28.4 | 18.1 | 20.2 | 0 of 603 |
| Saved Outpost-04 B | 20.2 | 18.2 | 57.3 | 1 of 601 |

No GPU textures, shader modules or pipelines were created during those samples.
A longer instrumented hub walk had one frame over budget out of 2879, at 44.5 ms.
The trace recorded a 39 ms V8 major collection in that interval. The 57.3 ms
outlier above was not traced, so its cause is unknown. The 33 ms target is still
open. These checks cover movement on one computer, not every fight or zone.

### Adaptive resolution check

The revised build uses Three.js ImageBitmapLoader so a missing boss map still
goes through the loading manager and falls back to the model's vertex colours.
Title frames no longer feed adaptive resolution. Previously, a few expensive
title frames could lower the initial resolution, causing the game to recreate
depth and bloom targets four, eight and twelve seconds into movement.

| Adaptive resolution fix | Worst arrival, ms | Movement p99, ms | Worst movement, ms | Movement frames over 33 ms |
|---|---:|---:|---:|---:|
| Zone 0, 10 s | 26.9 | 18.5 | 20.0 | 0 of 601 |
| Saved Corroded Noir floor 3, 10 s | 31.9 | 18.2 | 19.3 | 0 of 602 |
| Saved Outpost-04, 10 s | 28.2 | 18.2 | 18.6 | 0 of 603 |
| Zone 0, 40 s input sequence | 26.6 | 18.2 | 21.9 | 0 of 2404 |
| Saved Outpost-04, 40 s input sequence | 28.1 | 18.2 | 41.0 | 1 of 2413 |

All five arrival samples stayed under 33 ms. The GPU trace showed no texture
creation or pipeline compilation in these arrival and movement samples. The
single 41 ms hub frame still exceeds the normal play target. The long checks
repeat directional input and do not guarantee traversal of the whole map.

### Readiness before the camera move

The scene now waits for materials requested by the first update, including
wall patterns, shared metal and weapon textures, boss templates and equipment
models that upload their maps in stages. A prepared scene with new dependencies
compiles again after they settle. Level audio finishes independently of the
optional inventory timeout. A blocked or late wall projection keeps its still
mural instead of changing shaders during movement.

Two WebGPU runs delayed individual Zone 0 images by six seconds. The mural
arrived at 13.653 s, the compilation label appeared at 14.056 s and the circle
opened at 21.272 s. With the ribbed wall pattern the corresponding times were
14.637 s, 14.637 s and 22.150 s. These times include a scripted pause at the
title. Neither run requested another pipeline, shader or GPU texture during
the camera move or subsequent walk. The unit test separately checks the actual
call order, including a late material on a prepared return.

| Final build | Worst arrival, ms | Movement p99, ms | Worst movement, ms | Movement frames over 33 ms |
|---|---:|---:|---:|---:|
| Zone 0 | 27.7 | 18.4 | 44.2 | 1 of 600 |
| Saved Corroded Noir floor 3 | 23.6 | 18.3 | 18.9 | 0 of 601 |
| Saved Outpost-04 | 28.5 | 18.4 | 21.3 | 0 of 602 |
| Zone 0, delayed mural | 27.6 | 18.9 | 42.1 | 1 of 601 |
| Zone 0, delayed wall pattern | 18.7 | 18.4 | 40.4 | 1 of 600 |

All five entry sequences stayed below the 33 ms target. The three later
outliers did not coincide with a new shader or texture. Their cause was not
traced on this build. Saved locations used a simulated save and a page reload.

### First HUD paint on the hosted build

Three cold Brave runs against the hosted build at `db7b30228` showed a
74–89 ms frame at the HUD fade, about 3.8 seconds into Zone 0 and 1.08 seconds
into the hub. No new GPU texture, shader or pipeline appeared at the hitch.
Drawing the HUD at low opacity only after opening moved the hitch to the
start of the camera move. Fully opaque black over the HUD also left the
hitch in place.

A CSS trial on the hosted page let the browser composite the actual HUD
at 0.4% opacity behind 99.6% black during the final covered frames. The
longest camera frames were 28.2 ms in Zone 0 and 27.5 ms in Outpost-04.
A separate 49.5 ms frame occurred ten seconds after opening in the hub.
The test used the same saved hub fixture and scripted movement as above.

## Forecasting landmark files

When an outpost is on screen, the download list uses each predicted floor’s seed and depth to select its landmark with the same rule as the renderer. During a descent the next floor can select the other model. Only its landmark is added to the return-to-hub request. Low detail skips both models. The title and destinations without a forecast keep the complete list. A generation retry can change the seed, in which case the actual floor loads its own model before entry.

Across the 15 zones with two variants, the omitted file is 26,712 to 803,084 bytes on disk. This is a reduction in speculative requests. Cache hits, later floors and transfer encoding determine actual network savings. The timings above predate this change.
