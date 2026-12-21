# Design: Photosensitive safety

Skills: `look-and-lighting`, `ui-input-accessibility`, `game-audio`.

## Decision: limits for everybody, setting on top

A setting alone protects only players who know they need it. The base look therefore stays under the limit, and the setting goes further.

## Decision: test the function, not the picture

`flickerLevel` is pure, so a test can prove the limit for all kinds and indices. Several lights together can still add up on screen; the check with recorded frames in task 3.4 covers the reference scenes.

## Note

This is not a medical guarantee, and the notice must not claim one. It says that the game contains flashing light and how to reduce it.
