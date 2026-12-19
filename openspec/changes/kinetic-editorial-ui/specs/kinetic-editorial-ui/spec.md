## ADDED Requirements

### Requirement: Bodoni Moda title sequence choreography
The title dialog SHALL render `.logo` in `Bodoni Moda` (`4.5rem` max, weight `400`, tracking `0.22em`) above the waveform glyph (`ref-37`). `animateTitleScreen` SHALL reveal sequentially with `expo.out`: waveform glyph (`0.55 s`), split `.logo` characters (`0.045 s` stagger, blur clearing over `0.72 s`), `.tagline` tracking collapse (`0.38em` to `0.18em`), `.menu-buttons` (`0.065 s` stagger), and footer lines, preserving `aria-label` on `.logo`.

#### Scenario: Character split accessibility and idempotence
- **WHEN** `animateTitleScreen` runs twice on the title dialog with reduced motion off
- **THEN** `.logo` splits once into `.gsap-char` spans with `aria-hidden="true"` and keeps the full title in `aria-label`

### Requirement: Logarithmic editorial dialog and banner motion
`animateDialogReveal`, `animatePlaceBanner`, `animateStreakPulse`, and `motion.ts` panel body reveals SHALL use logarithmic deceleration (`expo.out` / `cubic-bezier(0.16, 1, 0.3, 1)`), kill prior tweens on the same elements before starting, and leave panels visible and focusable on frame zero.

#### Scenario: Rapid dialog toggle kills prior tweens
- **WHEN** a dialog opens, closes, and re-opens within 100 ms
- **THEN** prior GSAP tweens on that dialog are killed cleanly without stacked transforms or stuck opacity

### Requirement: Subtle menu and shop micro-glitch
Non-title dialogs (`.dlg:not(.dlg-title-screen)`) SHALL play a brief `190 ms` horizontal settle (`collex-menu-glitch-in`) on open, and menu/shop/debug buttons SHALL apply a subtle `±0.6 px` arterial-crimson (`#FF2442`) and electric-cyan (`#18E0D0`) hover text-shadow plus a `2 px` cyan focus rail. Title screen and HUD combat counters SHALL omit this micro-glitch.

#### Scenario: Micro-glitch suppressed under reduced motion
- **WHEN** `.hud` carries `.reduced-motion` or `@media (prefers-reduced-motion: reduce)` is active
- **THEN** `.dlg` animations and transitions compute to `none` and no micro-glitch runs on open or hover

### Requirement: Pixel-glitch Zone warp transitions
The TSL post-processing pipeline (`src/engine/look.ts`) SHALL apply horizontal `64×36` quantized cyan/crimson scan-slice pixelation and boosted `rgbShift` (`warpPulse = uFade * (1 - uFade) * 4`) strictly when `uFade` is strictly between `0` and `1` during Zone warps. At rest (`uFade = 0`), `warpPulse` and `pixGate` SHALL equal `0` with zero chromatic blur.

#### Scenario: Zero resting distortion during normal play
- **WHEN** the post-processing pipeline renders a frame at `controls.fade = 0` (`uCollapse = 0`)
- **THEN** `warpPulse` contributes `0` extra RGB shift and `0` scan-slice tint, and at `controls.fade = 0.5` the warp pulse peaks at `1.0`

### Requirement: Deterministic test-mode and reduced-motion bypass
Under `?test=1` or `prefers-reduced-motion: reduce`, `animateTitleScreen`, `animateDialogReveal`, `animatePlaceBanner`, `animateStreakPulse`, and `motion.ts` panel transitions SHALL skip timeline playback and snap immediately to final resting transforms and opacity `1`.

#### Scenario: Streak pulse snaps to scale 1 in test mode
- **WHEN** `animateStreakPulse(el)` is called while `?test=1` is active
- **THEN** `el` rests immediately at `scale(1)` and `brightness(1)` with zero active GSAP tweens
