# Calmer glow

## Why

The glow of the post stack takes all the light of every pixel above a brightness of 0.96. White floors and freshly painted floors lie above it as a whole, so they spread a pale veil over everything dark on them. In Sector IV the darkest part of the player has a brightness of 0.21 with the glow and 0.004 without it. The dark outlines of attack markers fade the same way: on white and yellow ground the marker reaches a contrast of about 1.7 to 1 instead of the 3 to 1 it needs (Collex-awgd).

## What Changes

- Only light above 2.4 glows, and only the part above it. Lamps, neon and beams are brighter and keep their glow; floors and paint do not glow any more.
- Lamps, neon signs and screens are marked as light sources. They keep all of their glow, also the dim ones, so the wet neon look stays.
- Strength and radius of the glow stay as they are.

## Impact

- `src/engine/glow.ts` (new), one line in `src/engine/look.ts` and one line in each of the four materials with lamps (fixtures, stations and props, landmarks, lightboxes of Outpost I). No new pass, no new draw call.
- It changes the picture in every zone at the quality levels mid, high and ultra, so it needs the owner's sign-off in the trial version. Minimal and low have no glow.
