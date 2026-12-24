# Design: Combat Feel, Hitstop, and Telegraphs

## Governing Rules & Applicable Skills
- Binding rules: [AGENTS.md](../../../../AGENTS.md).
- Applicable skills: `game-systems`, `threejs-webgpu-tsl`, `game-feel`, `ui-input-accessibility`.

## File map
- Hit-stop: `src/game/contracts/feedback.ts` holds the table, `src/game/game/loop.ts` holds the time.
- Remembered inputs: `src/sim/systems/swingInput.ts`.
- Still marks: `Fx.setReducedMotion` in `src/game/view/fx/index.ts` passes the setting on every frame.
  - Floor marks: `Telegraphs.calm` leaves out the strike flash. The uniform `DecalBatch.still` stops the stripes; loot rings in the same batch class are not affected.
  - Boss lines: `LiveBossTelegraphs.calm` draws the three line renderers at time 0. Dashes, pulse and rotation depend only on that time, while the progress of the attack is set separately, so the warning still grows.

The moment of the strike stays visible without the flash: the fill reaches the outline, and the full mark stays for 8 steps.

## Withdrawn on 2026-12-23
- **1.4 `snapshot().combat`.** It does not exist and nothing would read it. The loop tests cover hit-stop.
- **2.1 Directional camera kick.** The approved event table (`feedback-effects`) already moves the camera on impacts. A second impulse would add to values the owner approved. The former module was never loaded and was removed in `f4c390ab`.
- **2.2 Mesh-line telegraphs.** Already built and specified in `animated-mesh-lines-telegraphs`: bosses use `Line2` (`fx/liveBossTelegraphs.ts`), enemies use floor marks (`fx/telegraphs.ts`). `THREE.LineSegments` is outdated.
- **2.4 Wiring for 2.1 and 2.2.** Nothing is left to wire.
- **Replacement rings for reduced motion.** A ring would hide the real shape of a cone or a lane. The mark keeps its shape and only stops moving.
