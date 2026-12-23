# Proposal: Overlay texts appear word by word

## Why
The owner asked on 23 December 2026: overlay texts, such as those on entering a Zone, should be animated too, quicker than conversations, word by word, with a subtle "boop" at low but audible volume. Until now they simply faded in.

## What Changes
- Loading title, place name, story lines, notifications, tutorial task, boss alert and the open exit reveal their words one after another.
- One soft low tone per word, through the effects volume.
- Texts wait until they can be seen: behind the loading screen or the arrival flight nothing plays.
- Reduced motion shows the whole text at once, silently.

## Impact
- `src/game/hud/wordReveal.ts`, the parts that show these texts, one new interface sound. No new package.
