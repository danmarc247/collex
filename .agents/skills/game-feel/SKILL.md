---
name: game-feel
description: Use when working on how the game feels to play - smooth motion and render interpolation, input responsiveness, camera behaviour, animation states and blending, hit feedback, screen shake - or when recording a clip to judge it.
---

# Game feel

Targets live in `GAME.md` under Quality bar.

## Render interpolation

The simulation runs at 60 steps per second; displays run at 60, 120 or 144 Hz. Without interpolation, motion stutters on anything but 60.

```ts
// sim: keep the previous and the current transform of every moving entity
function step() { prev.copy(cur); /* advance cur */ }
// frame loop
acc += dt; while (acc >= STEP) { step(); acc -= STEP; }
const alpha = acc / STEP;                                   // 0..1 between the last two steps
object.position.lerpVectors(prevPos, curPos, alpha);
object.quaternion.slerpQuaternions(prevRot, curRot, alpha);
```

- Tested: positions at alpha 0, 0.25, 0.5, 0.75, 1 were evenly spaced between two steps.
- Store `Prev` and `Cur` transform traits in the ECS. Rendering reads both and never writes either.
- On a teleport or respawn set `prev = cur`, or the object streaks across the screen for one frame.
- In test mode alpha is 1, so screenshots show exact simulation state.
- The camera follows the interpolated target, not the raw simulation position.

## Input

- Read input at the start of the frame and apply it in the first simulation step of that frame.
- Target: visible response within 2 frames. Start the animation, sound or effect in the step that consumes the action, even if the gameplay result comes later (wind-up).
- Forgiveness: accept a jump shortly after leaving a ledge and shortly before landing (about 6 steps each). Count in steps, not milliseconds, so it stays deterministic.
- Measure: stamp the action with `event.timeStamp`, stamp the first render that shows its effect with `performance.now()`, report the difference in the debug overlay (method not run in testing).

## Camera

- Smooth toward the target with the time from `GAME.md` (camera-controls: `smoothTime`), never a hard lock.
- Collide with level geometry through the BVH so the camera does not pass through walls.
- Shake is an offset added after smoothing, decays quickly, and is off when reduced motion is set.
- Keep the field of view fixed during play; change it only as a deliberate effect.

## Animation

- One state machine per character (`xstate` or a small table): `idle`, `move`, `jump`, `fall`, `land`, `act`, `hit`. Simulation state selects the animation state; animations never drive gameplay.
- Blend with the mixer, using the time from `GAME.md`:

```ts
next.reset().play();
current.crossFadeTo(next, 0.2, false);
```

  Tested: cross-fade between two clips of the KayKit character while rendering.
- Scale locomotion clip speed to movement speed so feet do not slide.
- Characters from one pack family share clip names; keep a single table from animation state to clip name.

## Feedback

Every player action answers on at least two channels. Keep one table in `src/game/feedback.ts`:

| Event | Animation | Sound | Particles | Camera | HUD |
|---|---|---|---|---|---|
| jump | jump clip | zzfx blip | dust puff | none | none |
| hit taken | hit clip | impact | sparks | short shake | flash |

Systems emit events on the bus; one feedback system maps events to the table. A short freeze of 2 to 4 steps on a heavy hit is done in this system by pausing the step loop, not with timers.

## Judging feel

Tools: Playwright plus `ffmpeg`. Tested: 120 frames captured and encoded in 13 s on the software renderer.

```js
for (let i = 0; i < frames; i++) {
  await page.evaluate(() => window.__game.frame());          // one step, one render
  await page.screenshot({ path: `frames/f${String(i).padStart(4, '0')}.png` });
}
// ffmpeg -y -framerate 60 -i frames/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 20 clip.mp4
```

- The clip is frame-exact at 60 fps however slow the machine is, because each frame is stepped, not recorded live.
- Drive it with a scripted action list (`setActions`) so the same clip can be re-recorded after a change.
- A clip shows motion, timing and blending. It cannot show input latency or real smoothness; the owner checks those by playing on a real machine.

## Rules

- Feel changes need a clip in the bead and the owner's sign-off.
- Tuning values (speeds, blend times, shake strength, forgiveness windows) sit in one data file per system, not scattered through code.
