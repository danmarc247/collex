# Tasks: Zero-Pop-In Dynamic Asset Streaming, Pre-Compilation & Dithered Reveal

## 1. Residency Manifest & Progress
- [ ] 1.1 Implement 4-tier residency manifest schema (`boot`, `critical`, `near`, `far`) with exact byte size tracking.
- [ ] 1.2 Implement exact byte-accurate loading progress calculation (`loadedBytes / totalManifestBytes`).

## 2. GPU Compilation & Staging Barrier
- [ ] 2.1 Implement hidden staging mesh creation for streamed assets.
- [ ] 2.2 Wire mandatory `renderer.compileAsync` and `renderer.initTexture` barrier behind `orbitalTransitionOverlay`.

## 3. Time-Sliced Integration Queue
- [ ] 3.1 Create `src/engine/assets/streamQueue.ts` for priority-sorted background fetch and decode.
- [ ] 3.2 Enforce strict `<= 4.0 ms` per-frame time-sliced integration limit on the main thread.

## 4. TSL Bayer Dithered Reveal
- [x] 4.1 Implement TSL screen-space 4x4 Bayer dither reveal material node (`uReveal: 0 -> 1`, `200–300 ms`).
- [x] 4.2 Add `reducedMotion` accessibility bypass for instant dither resolution.

## 5. Predictive Prefetch & Hysteresis LOD
- [ ] 5.1 Implement predictive prefetch triggers at `>= 75%` Floor Clearance and room exit approach.
- [ ] 5.2 Implement `6 m` hysteresis band (`promote <= 22 m`, `demote >= 28 m`) and integrate with `memoryBudget.ts`.

## 6. E2E Verification Gate
- [ ] 6.1 Implement Playwright E2E verification tests under network throttling asserting zero visible uncompiled assets and worst frame `<= 33 ms`.
