# Design: smooth-frames

Measurements behind the evidence in `verification.md`.

## Picture of the default test frame, 24 December 2026

Chromium, WebGL 2 in software, 1024×768 at pixel ratio 2, seed 7, buffer 1433×1075. The commit before the
change (`0632d19c^`) and the change itself (`0632d19c`) were built with the packages of their own lock file.

| Compared | Pixels that differ, of 3,145,728 | Where |
|---|---|---|
| Before, two loads of the same build | 15,758 | place title only |
| After, two loads of the same build | 11,325 | place title only |
| Before against after | 15,758 | place title only |
| After, with and without canvas MSAA | 14,088 | place title only |
| Build of 24 December, repeated loads (a run of three, a run of two) | 0 within each run | none |
| Build of 24 December, with and without canvas MSAA | 0 | none |

The place title "OUTPOST-04" lies over the canvas and fades in by wall-clock time, so its opacity depends on
the moment of the screenshot. That was the different hash. Draw calls and triangles were equal in every load.
Neither the canvas without MSAA nor the later building of distant figures changes a pixel.

## 50 enemies, before and after task 5.8, 24 December 2026

Chromium 161, WebGL 2 on the physical GPU (ANGLE, D3D12, NVIDIA GeForce RTX 5090) under WSL, Tenement Row,
seed 7, tier mid. The machine was shared and busy (load 65 on 32 cores), so the absolute times are too high.
Old and new were therefore measured in turns, 16 rounds of 45 frames each.

| Measure | Before | After |
|---|---|---|
| Objects in the scene | 2,891 | 768 |
| CPU time per frame, median of the rounds | 18.4 ms | 15.2 ms |
| Saving in the same round, median | | 3.5 ms, faster in 16 of 16 rounds |
| `updateMatrixWorld`, own time per frame (one CPU profile each) | 2.61 ms | 0.92 ms |
| `project` (the renderer visits the scene), own time per frame | 1.40 ms | 0.14 ms |

The picture stays the same: plain figures, the kits of Sector II and Outpost-04 were compared at two moments
each, in software. Old against new differs by at most 8 pixels and one level more than two loads of the old
build.

## Adaptive resolution in the running game, 24 December 2026

Production build, live loop, Tenement (review jump `species-size`), tier mid, window 1280×720, WebGL 2 on the
physical GPU (same browser and machine as above, load about 28). After 8 seconds of play, Chromium slowed the
CPU down 8 times for 12 seconds and then released it. Buffer width and height were read from the canvas on
every frame.

| Seconds in the recording | Buffer | Share of full resolution |
|---|---|---|
| 0 to 17.3, slowed down from about 15.4 | 1088×612 | 100 % |
| 17.3 | 924×520 | 85 % |
| 18.0 | 786×442 | 72 % |
| 18.8 | 668×375 | 61 % |
| 19.5 | 652×367 | 60 %, the floor; it stays there until the release |
| 33.4 | 707×397 | 65 % |
| 37.4 to 57.7 | 761×428 to 1033×581 | one step of 5 % about every 4 s |
| 61.7 | 1088×612 | 100 %, frames at 16.7 ms |

Frames took about 420 to 460 ms during the steps down and 16.7 ms on every step up. Pictures of the canvas from
the three phases show the same framing and light, only softer at 60 %.
