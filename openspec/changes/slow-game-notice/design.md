Skills: `performance-budgets`, `ui-input-accessibility`. Systems: the real-time loop, the HUD and the pause menu. `src/sim` does not change.

## Decision: the rate is judged second by second

- **Smoothed frame rate.** One long frame weighs on it for many frames.
- **Ten seconds in a row, each below 20 frames per second (chosen).** A hitch spoils one second at most and a single quick frame does not matter. One frame counts as one second at most, so a computer that wakes up is not slow. Loading, a hidden tab, the pause menu, any open panel and the ending start the count again.

## Decision: a strip during play, the same question in the pause menu

- **A dialog.** It would stop play for something that is not urgent.
- **New keys for the answer.** Every key and pad button can be bound already, and a wrong press in a fight would reload the page.
- **Strip plus pause menu (chosen).** The strip takes a click. The pause menu already works with keyboard and controller, so the question waits there too, below the normal buttons, and RESUME keeps the first focus.

## Decision: one clear step

A game below 20 frames per second is at a third of its target, so everything above Low is offered Low, and Low is offered Minimal. On Minimal there is nothing left to lower; the notice then names hardware acceleration in the browser settings, the usual cause.

A new quality needs a reload. The yes therefore saves, reloads and goes on with the same character. The session flag is kept in `sessionStorage`, so the reload does not ask again.

## Decision: when long frames are not a stall

Three frames over 100 ms in a row mean the computer is slow. From then on a frame over 250 ms counts, as 250 ms, so no single frame causes a step by itself.
