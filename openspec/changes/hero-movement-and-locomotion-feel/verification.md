# Verification Traceability: hero-movement-and-locomotion-feel

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.2):
- Unit suite: `heroLocomotion.test.ts` (accel/decel ramps, micro-turns, tangential wall/corner sliding, dodge input buffer & cancel, string-pulled click-to-move & WASD override, surface/paint traction, alternating L/R stride foley events)
- Browser suite: `heroLocomotion.browser.test.ts` (TSL afterimage ghosts by tier, `?forceWebGL=1`, `rig.lean` & `reducedMotion`, foot IK grounding, read-only render sync, HUD dodge cooldown indicator)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Snappy acceleration start and crisp dry-floor stop | Planned unit test (heroLocomotion) | TBD | Pending implementation |
| Micro-turn preserves speed while sharp reversal pivots cleanly | Planned unit test (heroLocomotion) | TBD | Pending implementation |
| Diagonal wall contact preserves tangential glide speed | Planned unit test (heroLocomotion) | TBD | Pending implementation |
| Brushing a hex wall corner glides smoothly past without snagging | Planned unit test (heroLocomotion) | TBD | Pending implementation |
| Buffered dodge during attack active frames cancels immediately into recovery | Planned unit test (heroLocomotion) | TBD | Pending implementation |
| Dodge applies energy cost, i-frames, cooldown, and HUD readiness state | Planned browser test (heroLocomotion) | TBD | Pending implementation |
| Click-to-move string-pulls smoothly around wall corners | Planned unit test (heroLocomotion) | TBD | Pending implementation |
| Directional WASD input cancels active click-to-move on the same step | Planned unit test (heroLocomotion) | TBD | Pending implementation |
| Wet asphalt carries subtle momentum while ferrofluid and ochre apply drag | Planned unit test (heroLocomotion) | TBD | Pending implementation |
| Cyan paint boosts speed and footfall events alternate stride phases cleanly | Planned unit test (heroLocomotion) | TBD | Pending implementation |
| Dodge spawns TSL afterimage ghosts on mid+ tiers and none on low tier | Planned browser test (heroLocomotion) | TBD | Pending implementation |
| Turning and accelerating apply damped rig lean without mutating ECS state | Planned browser test (heroLocomotion) | TBD | Pending implementation |
| Foot IK grounding keeps planted sole at floor height across walk and stop-plant | Planned browser test (heroLocomotion) | TBD | Pending implementation |
