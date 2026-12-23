# Verification for menu-screen-stack

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Push and pop | `tests/unit/hud/menuStack.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Pushing settings above title then popping preserved the earlier immutable arrays |
| Duplicate push is ignored | `tests/unit/hud/menuStack.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — A duplicate of the top or lower screen kept the same stack reference |
| Depth limit | `tests/unit/hud/menuStack.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — A fifth entry left pause, settings and both confirmations unchanged |
| Replace | `tests/unit/hud/menuStack.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Replacing settings with inventory preserved the pause root |
| Flow change clears | `tests/browser/hud.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Forcing playing flow cleared pause and settings, hid the backdrop and released input |
| Screen below is inert | `tests/browser/hud.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Pause stayed mounted, inert and at 40 percent brightness with focus inside settings |
| Scrim only while a screen is open | `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Chromium measured black at 72 percent opacity and hit the game canvas once the stack emptied |
| Escape closes the top screen only | `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — One Escape from settings exposed only pause and restored the opener |
| Escape resumes from pause | `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Escape from pause emptied the stack and returned the game snapshot to playing |
| Escape on title does nothing | `tests/browser/hud.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Escape on title or death left the root unchanged and sent no flow request |
| Held key does not pop twice | `tests/unit/hud/menuStack.test.ts`, `tests/browser/hud.browser.test.ts`, `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — The three-entry Escape reducer popped once across sixty events. Real repeated keydowns in settings left pause open |
| Focus enters on push | `tests/browser/hud.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — The display tab received focus synchronously on opening settings |
| Tab does not leave | `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Shift+Tab wrapped to Close and Tab returned to the first settings tab |
| Focus returns to the opener | `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — The keyboard opener in pause regained focus after Escape |
| Opener is gone | `tests/browser/hud.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Removing or disabling the opener restored focus to Resume |
| Pad moves focus | `tests/browser/hud.browser.test.ts`, `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at ca1cdff4 — Injected standard D-pad down in production Chromium while the loop was paused. Focus moved from Resume to Settings |
| Pad repeat timing | `tests/unit/engine/gamepadMapping.test.ts`, `tests/browser/hud.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at ca1cdff4 — At millisecond resolution over 700 ms the focused pause button advanced exactly at 0, 350, 460, 570 and 680 ms |
| Pad back | `tests/browser/hud.browser.test.ts`, `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at ca1cdff4 — A activated settings, B returned focus to its opener on pause, and a second B resumed the running game |
| Stick below threshold | `tests/unit/engine/gamepadMapping.test.ts`, `tests/browser/hud.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at ca1cdff4 — 0.4 downward left focus at Resume. Both signs of 0.5 were neutral and 0.51 moved focus |
| Game actions do not leak | `tests/unit/engine/gamepadMapping.test.ts`, `tests/browser/hud.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at ca1cdff4 — Rebound Enter produced no interaction. A resumed play without an attack or interaction until the button was released and pressed again |
| Opening settings from pause | `tests/browser/hud.browser.test.ts`, `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Both button click and keyboard activation opened settings over the mounted pause root |
| No cross imports | `tests/unit/architecture/boundaries.test.ts` | Collex-xj8 | PASS 2026-12-22 at de70e1dd — The source scan found no direct imports between screens. Dependency Cruiser also enforced the HUD screen rule across the source tree |
| Pause pauses | `tests/browser/menuStack.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — The real-time game loop presented sixty frames in pause settings without running a simulation step |
| Last pausing screen leaves | `tests/browser/menuStack.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Popping settings kept simulation suspended and leaving pause advanced one step on the next frame |
| Normal motion budget | `tests/browser/screenMotion.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at de70e1dd — Pause, settings and inventory focused on opening and all measured CSS and GSAP entrances including button staggering fit within 190 ms. The initial title has separate kinetic choreography |
| Reduced motion | `tests/browser/hud.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — With reduced motion enabled settings was focused and fully opaque with no active animation immediately on opening |
| Focus ring | `tests/e2e/menu-stack.spec.ts` | Collex-xj8 | PASS 2026-12-22 at 5afe4a15 — Chromium computed a solid 2px rgb(24, 224, 208) outline on the keyboard-focused Settings button with default skin |
| No glow | `tests/browser/screenMotion.browser.test.ts` | Collex-xj8 | PASS 2026-12-22 at de70e1dd — Chromium inspected mounted dialog roots, the map and their buttons including selected inventory and loadout controls. Computed shadows were none and radii were zero |

## Focused verification on 23 December 2026

At `c6b3e6a1`, The pure reducer and screen types in `menu/stack.ts` passed the menu stack unit and browser tests. The overlay machine is still in use, so its migration remains open.
