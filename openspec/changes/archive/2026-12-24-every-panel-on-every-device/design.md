## Context

The HUD used fixed keyboard shortcuts alongside the action bindings. The gamepad D-pad also drives menu navigation.

## Decisions

Use the action table for input, hints and Controls. Resolve existing saved rows before filling missing panel actions. Leave a new slot empty if the player already uses its default. This preserves existing layouts without a save version change.

During play the gamepad sends panel presses through player input. Once a panel captures input the menu owns directional presses. Consume the opening press until release so it cannot also move focus.

## Risks and verification

Test saved conflicts, keyboard rebinding, mouse buttons and held D-pad presses through the loop. Check the Controls rows and hint text in Chromium.
