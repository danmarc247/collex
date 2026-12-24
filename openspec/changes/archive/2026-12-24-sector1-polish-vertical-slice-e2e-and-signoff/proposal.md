# Proposal: Sector I run and quality checks

## Goal

Check the whole first Sector in the running game: Outpost-04, a Zone, its boss and the way back, without an error. Guard its look, its text and its drawing cost.

## Scope

- One run through the real game in Chromium on WebGL 2 (`tests/browser/sectorOneRun.browser.test.ts`), next to the shorter Playwright tests of the title, the gate and the descent.
- Draw calls and simulation time under a crowd, with the limits in [GAME.md](../../../../GAME.md).
- Exposure of the reference picture, a font floor of 12 px and a scan for banned film words.

## Non-Goals

- New game features or packages.
- Frame time on a real graphics card (Collex-urj3.11) and golden screenshots (Collex-nv8).
