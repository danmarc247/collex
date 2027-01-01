# Crowd labels and stim cooldown on 1 January 2027

Collex-9iu7 and Collex-be53. The baseline was `5ad6062ac`. World observations are shared for the duration of one presentation frame. A change to the stim timer used to force a recursive copy check of every item and its nested objects for up to 900 consecutive ticks. The new path checks the contents and creates a shallow frozen snapshot when only the timer changed. A previous frame must retain its old timer. A workshop order or an in-place stat edit must invalidate the snapshot even if no money changed hands.

The first 24 nearby enemies used to exhaust the nameplate candidate list, even if none was visible. The feed now checks priority before projecting additional candidates. An occluded candidate can be replaced by any visible one. The final overlay still places at most 12 bars. Drops outside the viewport no longer displace a visible label when gear comparisons are off. Both passes keep all map inputs.

## CPU checks

The full-bag test used seed 7, 40 level 25 epic helmets and seven blocks of 900 observation frames per run. It measured the median block time per frame with a countdown from 900 to 1. One baseline run took 59.4 µs. Three final runs took 19.9, 15.5 and 21.4 µs. With no cooldown the same check took 16.9 µs before and 27.2, 28.4 and 22.5 µs after. The stricter comparisons have a cost, and other tests ran concurrently.

The isolated nameplate pass with 190 enemies went from 8.0 µs to 24.3–25.0 µs. The old version stopped projecting at the first 24. The new version projected 74 in this distribution and retained 24. With 24 nearby enemies and 36 weaker ones followed by a wounded enemy, the regression test expects 25 projections. The rest of the map still sees all 61.

## WebGPU fights

Windows Brave, 1920 × 1080, mid preset, Corroded Noir, seed 7, god mode. Warm for 30 frames, then 80 and 90 benchmark frames. Add equal numbers of five enemy kinds at radius 3 m (50 total) or radii 3 and 5 m (190 total). Advance 60 frames and attack for 300. Enemy counts fall as the fight progresses. Each pair used a fresh browser, alternating the build order. The software test suite ran concurrently. Test mode fixes crowd animation cadence, so this exercise cannot measure the adaptive cadence in live play.

| Added enemies | Build | Mean frame ms by run | Frame p95 ms by run | Worst frame ms | Peak draws |
| --- | --- | --- | --- | ---: | ---: |
| 50 | Before | 9.66, 9.75, 9.44 | 12.9, 12.9, 11.8 | 33.2 | 134 |
| 50 | After | 9.00, 9.47, 10.90 | 12.5, 13.6, 14.2 | 33.1 | 134 |
| 190 | Before | 15.56, 15.79, 16.15 | 31.9, 31.9, 32.4 | 63.0 | 136 |
| 190 | After | 14.95, 15.65, 16.74 | 31.3, 31.8, 32.5 | 65.5 | 136 |

All three 50-enemy runs met the 16.7 ms target at p95. All three 190-enemy runs missed it. The differences between builds do not establish an overall frame-rate improvement. The local raw logs, harnesses and CPU probes are under `review/2027-01-01/hud-performance/`. In the logs A means the first port of each pair. The baseline ran first in pairs 1 and 3 and second in pair 2.
