## Decision: a plain stack reducer, not a second XState machine

- **XState overlay machine (today).** Flat states. Nesting (settings over the title, a confirm over settings) would need parallel or hierarchical states per pair, and each new screen adds transitions to every other state.
- **Plain reducer (chosen).** `stack: ScreenId[]` and four pure functions. Testable without a DOM, no new dependency, and a new screen is one registry entry. The flow machine for `title`/`playing`/`paused`/`dead` stays in the simulation's app flow; the stack only reflects it (`flow` changes call `clear` or `replace`).

## Decision: lower screens stay mounted

Unmounting the screen below loses its scroll position, tab and focused element. Keeping it mounted with the `inert` attribute costs nothing at the sizes involved (at most 4 screens) and makes pop instant.

## Decision: Escape on a root screen

The title is the root: Escape does nothing there. Pause is a root while `flow` is `paused`: Escape resumes (as today). Dead has no Escape exit, as today.
