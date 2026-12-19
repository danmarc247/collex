# Design: Accessibility, Controller & HUD Polish

## Skills & Systems
- Skills: `ui-input-accessibility`, `test-strategy`, `superpowers`
- Systems: `src/engine/input/`, `src/game/hud/`, `src/sim/`

## Architecture & Compliance
- Complies with AGENTS.md rules. HUD overlays are HTML/CSS over the WebGPU canvas.
- Input actions flow through action maps; raw keys are never read directly.
- Accessibility tests use `@axe-core/playwright`.
