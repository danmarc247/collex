## Approved combat feedback

On 2026-12-22 the owner approved the five-cue preview and the event table in the hit-feedback spec. The loop reads `FEEDBACK` through `src/game/feedback.ts`. A critical hit holds two steps, an explosion holds three and an Understudy death holds four with a 0.85 shake impulse.

The screen limiter caps opacity at 0.25 even for a white 0.3 boss request. Reduced motion and test mode suppress shake and hit-stop and cap flash at 0.15. Reduce flashing suppresses both flash and pulse.

Within each frame the strongest request wins independently for each channel. After a freeze ends, six steps of recovery suppress requests of two steps or less. Three- and four-step requests still apply.
