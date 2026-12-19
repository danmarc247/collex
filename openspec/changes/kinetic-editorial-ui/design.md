## Approach

Align the kinetic UI and post-processing transition pipeline with `DESIGN.md` (Typography, Shapes, Components, Post-Processing Restraint) and `mood.md` (`ref-10`, `ref-11`, `ref-23`, `ref-30`, `ref-37`, `ref-78`, `ref-79`). Separate fast DOM editorial motion (`gsap` + `motion.ts` + CSS micro-glitch) from WebGPU/TSL warp pulses (`uFade` in `src/engine/look.ts`), ensuring deterministic resting frames under `?test=1` and `prefers-reduced-motion`.

## Applicable Skills and Rules

- `ui-input-accessibility`: `Bodoni Moda` / `Inter` / `IBM Plex Mono` hierarchy, `aria-label` preservation on split headings, `2 px` cyan focus rail, `prefers-reduced-motion` support.
- `threejs-webgpu-tsl`: TSL `screenUV` quantized `pixCell` scan-slice glitch node in `src/engine/look.ts`, WebGL 2 fallback compatible (`AGENTS.md` Rules 1–2).
- `verify-game` & `review-loop`: Deterministic `?test=1` screenshots with zero mid-tween ambiguity.

## Modules Touched

- `index.html`: Google Fonts stylesheet for `Bodoni Moda`, `Inter`, and `IBM Plex Mono`.
- `src/engine/gsapUi.ts`: `animateTitleScreen`, `animateDialogReveal`, `animatePlaceBanner`, `animateStreakPulse`.
- `src/engine/motion.ts`: Logarithmic panel body reveal and reduced-motion/test-mode gating.
- `src/game/hud/hud.css`: `--font-serif` (`Bodoni Moda`), `collex-menu-glitch-in`, hover micro-glitch, chamfered `.dlg` frames, cyan focus rails.
- `src/engine/look.ts`: `uFade`-driven `warpPulse` and `64×36` scan-slice `pixGate` in the TSL post pipeline.

## Trade-offs

- **CSS keyframes for micro-glitch vs JS timers:** Implementing `collex-menu-glitch-in` and hover chromatic split in CSS (`hud.css`) keeps zero JS overhead, avoids per-button GSAP allocations, and honors `.hud.reduced-motion` and `@media (prefers-reduced-motion: reduce)` automatically.
- **Resting zero-cost TSL branch:** Multiplying `pixGate` and extra `rgbShift` by `warpPulse = uFade * (1 - uFade) * 4` avoids conditional shader recompilation while producing zero visual change when `uFade === 0`.
