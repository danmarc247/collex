# First kills on 1 January 2027

Collex-tulf repeated the build 116 workload on Windows Brave and an RTX 5090 at 1440 × 810, mid, seed 7, Corroded Noir. After five frames in god mode and 60 quiet frames, spawn eight ordinary and two elite enemies of each of the five kinds at radius 2. Wait 60 frames, hold attack and measure 600 frames. All eight timed runs rendered 600 frames. The first four enemies fell together. A separate control hid the play HUD while keeping its updates running. This isolates painting only. A preliminary browser run with a 264 ms median presentation interval and a 2.4 ms median GPU time was discarded as throttled. The measured runs disabled background throttling and frame limiting. The machine was also running software browser tests.

The direct entry bypasses the title screen, so the first streak fetched Bodoni Moda at the first kills on both backends. Loading just the digits with the other fight fonts under the existing 1.5 second timeout removed that request in all four repeats. The title already uses this face. The browser test in `tests/browser/worldText.browser.test.ts` covers the family, missing fonts, the timeout and avoiding fallback downloads.

| Path | Before p95 / max ms | After p95 / max ms | After frame intervals over 33 ms |
| --- | --- | --- | --- |
| WebGPU | 12.8 / 56.4 | 13.4 / 59.6 | 3, 18, 56, 460 |
| WebGPU with HUD hidden | 12.2 / 57.1 | 11.2 / 60.5 | 521 |
| WebGL 2 | 13.3 / 41.4 | 11.8 / 26.8 | none |
| WebGL 2 with HUD hidden | 11.7 / 30.2 | 10.5 / 25.4 | none |

The font request was only one contributor. In a separate WebGPU trace without per-frame snapshots, the first four deaths used 2.8 ms of simulation, 10.1 ms of level updates, 2.0 ms of HUD updates and 3.8 ms of rendering. The presentation interval was 43.4 ms. No shader or pipeline was created at the first kills. Further into the fight a single external texture upload took 49.2 ms, and a second run showed 50.4 ms. Its frame number varied. This warrants separate attribution. The measurements do not establish uninterrupted 60 fps.

Local captures and the inputs for the paired runs are under `review/2027-01-01/fights/`. The logs are `killbenchout` before, `killfont` after and `kproflog2` for the instrumented run.

## Separating the inventory preview from the first kills

Two more instrumented WebGPU runs showed an external 1024 × 1024 upload costing 49.7 and 48.4 ms during the inventory preview's idle preparation. Both controls with that preparation disabled had zero external uploads. The early spikes could still occur with the preview disabled.

Regular play already prepares the preview under the arrival screen. Direct test entry skips that screen. The benchmark now awaits preparation before starting its frame timer. A loading screen can also take over a queued idle job and join an upload already underway. The original measurements above include the extra work and should be kept separate from these results.

Four repeats of 600 frames each recorded zero external texture uploads during measurement. Intervals above 33 ms were 46.7 ms at frame 91, 33.2 and 36.5 ms at frames 18 and 92, 41.1 ms at frame 56, and none on the fourth run. The two middle runs had the old control URL fragment, which has no effect on the revised build. The separate early spikes still vary across runs. Local logs are in the same folder under `ktracelog` and `kfinal`.
