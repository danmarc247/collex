## Decision: capture in the input module

- **Capture in the HUD with its own keydown listener.** Simple, but two listeners for one key, and the game's own `press()` would fire an action while the player is trying to bind it.
- **Capture mode in `createInput` (chosen).** `input.capture(cb)` swallows the next key, mouse button or pad button press, calls `cb(code)` once, and suppresses action edges for that press. One owner of raw input, as AGENTS.md architecture says.

## Decision: conflicts ask, they do not silently steal

Swap exchanges the two actions' inputs; Replace removes the input from the other action (blocked if that leaves it with no binding); Cancel keeps both. A silent steal would leave the player unable to dodge without knowing why.

## Decision: gamepad bindings by standard button index

Standard mapping indices 0 to 15 (the browser's `Gamepad.mapping === 'standard'`). Pads with another mapping use the defaults and the tab says "Controller layout not recognised: defaults in use".
