# Design: Save recovery and resume

Skills: `game-systems`, `ui-input-accessibility`, `test-strategy`.

## Decision: copies in IndexedDB under the slot key

`idb-keyval` is installed and already holds the saves. Copies get the slot key plus `.bak1` and `.bak2`.

## Decision: resume at floor start

Storing every enemy and drop would tie the save format to the simulation. The floor and the checkpoint already exist in the Zone progress.

## Decision: list the kills instead of a lower reward

The floor has the same seed, so each planned enemy has a stable spawn number. A list of numbers is small (150 to 200 per floor), pays every enemy exactly once and fits the XP budget of `campaign-level-pacing`. A flat penalty after a reload would punish players whose browser crashed.

## Risk

A write started in `pagehide` is not guaranteed to finish. The save on every floor change limits the loss to one floor, and the 12 s autosave stays.
