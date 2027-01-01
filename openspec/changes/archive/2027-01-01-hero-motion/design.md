# Design

- **A layer, not new clips.** `heroMotion/` writes the bones after the clip and the skeleton of K-04 (`HeroSkeleton.motion`). It takes state, step, speed and place from the snapshot and gives nothing back. Without it the clips play as before.
- **The step decides.** A blow is a course over phases (0 to 1 wind-up, 1 to 2 blow, 2 to 3 recovery). Phase 1 is the step on which the simulation deals the damage. The snapshot holds only the length of the whole attack; `strikeStep.ts` finds the phases by the rule of the simulation.
- **No delay.** The pose leaves its place in the first frame of a state. A dash is in its pose after four steps, a hit after three.
- **Feet.** A foot that stands is held in the world and is lifted when its place under the body is too far away. Feet follow the way covered, not a clock.
- **Weight.** Springs carry what comes late: chest, head, hammer, pelvis. They are at rest while a blow comes down, so nothing bends the contact.
- **Hands.** The hammer is placed first and both arms reach for it.
- **Reduced motion:** the poses stay; springs, breath, looks and trailing parts are off.
- **Enemies** keep their layer (`stance/`, `reactions/`). A wider stance now moves the front foot alone. Speed and length of step differ by at most 8 % either way, from the seed of the figure.
- **Cost** is one figure for K-04. The crowd gets no new work per frame.
