# sector1-polish-combat-feel-and-feedback Design

## Architecture & Components
1. **Two-Channel Feedback Dispatcher**: Listens to simulation attack, dodge, skill, stimpack, and parry events. Triggers at least two independent channels within `<= 2` frames (animation trigger, Web Audio foley synth / sampler, instanced particle emitter spawn, camera impulse event, HUD chip event).
2. **Hitstop & Camera Trauma Manager**:
   - Hitstop: Freezes simulation step updates for 2-4 frames upon heavy melee impact or critical strike without affecting fixed-step determinism state time accumulation.
   - Camera Trauma: Applies critically damped spring smoothing (`0.08–0.2 s`) for directional impacts and decay. Automatically disabled when `reducedMotion` is true in user preferences.
3. **World-Space Combat Telemetry (`WorldTextLayer`)**:
   - Renders floating damage numbers, critical callouts, ailment procs (`BURN`, `SHOCK`, `POISON`), and `STAGGER BREAK` banners in world space.
   - Uses pre-allocated object pools to guarantee zero per-frame garbage collection / allocation during combat spikes.
   - Respects player options toggle for world-space telemetry.
4. **Telegraphs & Decals Subsystem**:
   - Telegraphs: High-contrast geometric shapes (`>= 30` segments/steps) projected on floor shaders for ranged and heavy enemy wind-ups.
   - Persistent Decals: Slurry and paint splatter decals rendered onto batch-merged instanced floor buffers that persist across the entire Sector 01 run while strictly respecting the low/mid/high GPU draw-call budgets.
