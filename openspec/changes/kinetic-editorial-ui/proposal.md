## Why

Collex pairs clinical Swiss telemetry (`Inter` + `IBM Plex Mono`, 1 px hairlines, chamfered `#000000` frames) with high-fashion editorial gravity (`Bodoni Moda` title mark, `DESIGN.md` & `mood.md` `ref-10`, `ref-11`, `ref-23`, `ref-30`, `ref-37`, `ref-78`, `ref-79`). While `gsapUi.ts`, `motion.ts`, `hud.css`, and `look.ts` implement logarithmic editorial reveals, `Bodoni Moda` title sequencing, subtle menu/shop micro-glitches, and `uFade` pixel-glitch Zone warps, those behaviors lack a dedicated spec and end-to-end verification tests.

## What Changes

- Specify **Logarithmic Editorial Typography & GSAP Choreography** (`src/engine/gsapUi.ts`): `Bodoni Moda` `.logo` character split & blur-clear reveal, `.wave-glyph`, `.tagline` tracking collapse, staggered menu buttons, dialog reveals (`animateDialogReveal`), Zone place banners (`animatePlaceBanner`), and kill-streak pulses (`animateStreakPulse`) using `expo.out` (`cubic-bezier(0.16, 1, 0.3, 1)`).
- Specify **Motion Panel Reveals** (`src/engine/motion.ts`) and **Reduced-Motion / `?test=1` Bypass** so interactive controls remain immediately focusable and deterministic in test mode.
- Specify **Subtle Menu & Shop Micro-Glitch** (`src/game/hud/hud.css`): brief `190 ms` `collex-menu-glitch-in` entrance on non-title dialogs and subtle `±0.6 px` crimson/cyan hover chromatic split, suppressed under `.reduced-motion` and `@media (prefers-reduced-motion: reduce)`.
- Specify **Pixel-Glitch Zone Warp Transitions** (`src/engine/look.ts`): TSL `uFade`-driven `64×36` horizontal scan-slice pixelation and `rgbShift` pulse (`warpPulse`) active strictly during Zone transitions (`uFade` in `(0, 1)`) with zero resting chromatic blur (`uFade = 0`).

## Capabilities

### New Capabilities
- `kinetic-editorial-ui`: `Bodoni Moda` title choreography, logarithmic GSAP/Motion editorial HUD transitions, subtle menu/shop micro-glitch, reduced-motion bypass, and `uFade` pixel-glitch Zone warps.

### Modified Capabilities
None (`as-built-baseline/hud-motion` documents baseline motion counters; this change covers the full `DESIGN.md` & `mood.md` editorial UI + warp shader contract).

## Out of scope

- Changing `src/sim/` game flow state transitions or adding bouncy/elastic spring UI curves.
- Adding continuous resting chromatic aberration or CRT scanlines during normal play (`DESIGN.md` Post-Processing Restraint).

## Impact

- Code: `index.html`, `src/engine/gsapUi.ts`, `src/engine/motion.ts`, `src/engine/look.ts`, `src/game/hud/hud.css`, `src/game/hud/menus.ts`, `src/game/hud/dialog.ts`, `src/game/hud/index.ts`.
- No new packages, no new assets.
- Tests to add: `tests/browser/kineticUi.browser.test.ts`, `tests/browser/warpGlitch.browser.test.ts`.
