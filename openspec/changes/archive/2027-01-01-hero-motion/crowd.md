# Crowd check on 1 January 2027

Windows Brave, WebGPU, RTX 5090, mid, 1920 × 1080, seed 7, Corroded Noir. Spawn 38 of each of the five enemy kinds in two rings, wait 60 frames, hold attack for 300 measured frames. These are 190 added enemies at the start. The population can fall during the fight. Software browser verification ran concurrently.

| Run | Median frame ms | Frame p95 ms | Worst ms | GPU median ms | Simulation p95 ms | Peak draws |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 12.6 | 30.6 | 46.5 | 3.43 | 2.4 | 136 |
| 2 | 12.4 | 28.0 | 45.8 | 3.35 | 2.1 | 136 |
| 3 | 12.6 | 28.5 | 48.4 | 3.44 | 2.4 | 136 |

This heavier stress case misses the 16.7 ms frame target at p95 and finishes at about 587,260 triangles. The separate 50-enemy acceptance runs stay below 500,000 triangles. Raw logs are in `review/2027-01-01/fights/crowdlog1` through `crowdlog3`. All five boot scene comparisons passed on the updated build. No listening judgement is inferred from this run.
