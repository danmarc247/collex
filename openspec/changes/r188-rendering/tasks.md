## 1. Measure
- [ ] 1.1 Time the graphics card with `GPUTimer` in the Debug overlay and the benchmarks, with a new baseline
- [ ] 1.2 Show memory by creator in Debug and test Zone changes for leftovers

## 2. Light and picture
- [ ] 2.1 Dither the final picture and prove it on dark ramps (depends: 1.1)
- [ ] 2.2 Move contact shade into the material light, tune it again and remove the workarounds for black metal (depends: 1.1)
- [ ] 2.3 Bake a grid of local light per Zone from its neon and lamps (depends: 2.2)

## 3. Detail levels
- [ ] 3.1 Crossfade field props and landmarks with their shadows
- [ ] 3.2 Crossfade enemy bodies between full and crowd version per instance (depends: 3.1)
- [ ] 3.3 Try impostors and the meshlet pipeline on the densest scene, adopt or remove by the numbers (depends: 1.1, 3.2)

## 4. Screens and recordings
- [ ] 4.1 Draw live text on Outpost terminals with a fallback picture
- [ ] 4.2 Show one recorded apparition as splats sampled from a game model (depends: 1.1)

## 5. Close
- [ ] 5.1 Add REVIEW jumps with before and after pictures, run `npm run verify` and measure against the budgets (depends: 1.2, 2.1, 2.3, 3.3, 4.1, 4.2)
