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
