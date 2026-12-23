# Design: Photosensitive safety

Skills: `look-and-lighting`, `ui-input-accessibility`, `game-audio`.

## Decision: limits for everybody, setting on top

A setting alone protects only players who know they need it. The base look therefore stays under the limit, and the setting goes further.

## Decision: test the function, not the picture

`flickerLevel` is pure, so a test can prove the limit for all kinds and indices. Several lights together can still add up on screen; the check with recorded frames in task 3.4 covers the reference scenes.

## Decision: one flash limiter

`src/game/flashLimiter.ts` alone decides how bright the full-screen flash and the colour-shift pulse are; `game.ts` only reports the causes. Two starts are at least 0.35 s apart, so no second holds a fourth one.

## Decision: what *Reduce flashing* replaces

- Level lights and outpost tubes: `calmFlickerLevel`, a slow dimming between 65 % and 100 %. The tubes then neither crackle nor click.
- Full-screen flash and pulse: none. Light of explosions, zaps and muzzles: none.
- Boss and elite deaths: the calm sequence that reduced motion already has.
- Glitch transition: not drawn; the plain fade of the picture remains. Menus use the `fade` screen motion.
- Not changed: the short white tint of a hit enemy, which covers a small area, and the Collapse, which brightens once and slowly.

Settings stored before this option existed take the OS preference, as on a first start.

## Order

The limiter and the setting come first. The calmer default flicker (1.1) and the first-start notice (2.2) change what every player sees and wait for the owner's look.

## Note

This is not a medical guarantee, and the notice must not claim one. It says that the game contains flashing light and how to reduce it.

## Measured (22 Dec 2026)

150 pictures of 640 x 360, one every 2 ticks, seed 7, software renderer; flashes counted in cells of 8 x 8 pixels.

| Scene | Flicker | Most flashes per second in a cell | Picture area above 3 per second |
|---|---|---|---|
| reference | before | 8 | 0.64 % |
| reference | after | 3 | 0 % |
| tenement (start) | before | 2 | 0 % |
| tenement (start) | after | 2 | 0 % |
