## 1. Implementation (Already Built)
- [x] 1.1 Load `Bodoni Moda`, `Inter`, and `IBM Plex Mono` in `index.html` and map `--font-serif` / `.logo` tokens in `src/game/hud/hud.css`
- [x] 1.2 Implement logarithmic GSAP choreography (`animateTitleScreen`, `animateDialogReveal`, `animatePlaceBanner`, `animateStreakPulse`) with `isReducedMotion()` bypass in `src/engine/gsapUi.ts`
- [x] 1.3 Implement Motion panel entrance and reduced-motion skip in `src/engine/motion.ts`
- [x] 1.4 Add `collex-menu-glitch-in`, subtle crimson/cyan hover chromatic split, and `2 px` cyan focus rail in `src/game/hud/hud.css`
- [x] 1.5 Implement `uFade` `64×36` scan-slice pixel-glitch and `warpPulse` RGB shift in `src/engine/look.ts`

## 2. Tests (One Per Spec Scenario)
- [ ] 2.1 Browser test `tests/browser/kineticUi.browser.test.ts`: `animateTitleScreen` splits `.logo` into `.gsap-char` spans once while preserving `aria-label`
- [ ] 2.2 Browser test `tests/browser/kineticUi.browser.test.ts`: rapid open/close/open on `.dlg` kills prior GSAP tweens without leaving stuck opacity or stray transforms
- [ ] 2.3 Browser test `tests/browser/kineticUi.browser.test.ts`: `.hud.reduced-motion` disables `collex-menu-glitch-in` animation and hover micro-glitch
- [ ] 2.4 Browser test `tests/browser/warpGlitch.browser.test.ts`: `look.ts` post pipeline renders `uFade = 0` with zero scan-slice distortion and pulses cleanly at `uFade = 0.5` under `?forceWebGL=1`
- [ ] 2.5 Browser test `tests/browser/kineticUi.browser.test.ts`: `?test=1` skips `animateStreakPulse` and rests immediately at `scale(1)`

## 3. Verification
- [ ] 3.1 Run `npm run verify`
- [ ] 3.2 Capture title screen (`Bodoni Moda` + waveform glyph), dialog hover focus rail, and mid-warp glitch frame for owner review
