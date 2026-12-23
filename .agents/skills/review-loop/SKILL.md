---
name: review-loop
description: Use when preparing a change for the owner's review that alters what the player sees, hears or feels, when producing the screenshot gallery or clip for the owner, when running a playtest, or when deciding whether a change may merge.
---

# Human review loop

Tests prove a change is correct. They cannot tell whether it is beautiful or fun. The owner decides that, and this skill makes the decision take one minute instead of ten.

## Design pillars

`GAME.md` lists three pillars. In a proposal, name the pillar the change serves. A feature that serves none is cut or rewritten, however well it is built.

## What a change carries for review

There are no pull requests in this project: work lands on `main`. The review material goes into `review/<date>/` and is named in the bead.

| Change touches | Review must include |
|---|---|
| anything visible | fixed-camera gallery, before and after |
| look (tone mapping, light, post, palette) | the reference scene gallery, exposure statistics |
| motion, camera, animation, feedback | a clip of 5 to 10 s, recorded from a scripted action list |
| performance-sensitive code | counters per scene; frame times from the real-GPU machine when available |
| content | the asset in the viewer scene, asset lint output |
| sound | which events changed; measured loudness of new samples |

Text in the bead: bead id, OpenSpec change name, the pillar served, what to look at, what is knowingly unfinished.

## Producing the material

All with tools already in the stack; each step was run in testing.

- Gallery: for each named camera, `await page.evaluate((c) => window.__game.setCamera(c), name)` then `page.screenshot()`. Save under `review/<scene>-<camera>.png`.
- Before and after: run the gallery on the commit before the change and on the commit with it; put the pairs side by side in the bead.
- Clip: step frame by frame and encode with `ffmpeg` (skill `game-feel`). Keep it short; one clip per changed behaviour.
- CI: upload `review/` as a workflow artifact and link it in the bead. Attach images to tests with `testInfo.attach()` so they also appear in the Playwright HTML report.
- Screens and clips come from the WebGL 2 path. Say so in the bead; the owner checks the WebGPU path while playing.

## Sign-off

- For now (owner, 23 Dec 2026) look, feel and sound changes merge and close without the owner's look once they are built and tested. Record them as "accepted without the owner's look for now", never as seen or approved, and keep the Debug → REVIEW jump so the owner can reopen them. Tuning that depends on a playtest still waits for one.
- Purely internal changes (refactor, tests, tooling) merge on green checks.
- If the owner rejects, record the reason with `npx bd remember` when it is a lasting preference ("no screen shake on pickups"), so no later session proposes it again.

## Playtest

A playtest is a session where a person plays the current build, on a real device, without help. Run one after each milestone.

Checklist the owner fills in (keep as `docs/playtests/<date>.md`):

1. Device, browser, tier chosen at boot.
2. Time from opening the page to first input.
3. First moment of confusion: what, when.
4. First moment of delight: what, when.
5. Any stutter, pop-in, missing sound or visual glitch: where.
6. Controls: anything that did not respond as expected.
7. Which pillar felt strongest, which was missing.
8. One thing to cut, one thing to add.

After the session an agent turns each finding into a bead (bugs as `bug`, wishes as `feature`), linked to the playtest note. Findings that contradict a spec lead to an OpenSpec change, not a silent fix.

## What blocks a merge

- `npm run verify` not green.
- A budget in `GAME.md` exceeded without the owner's decision.
- Missing gallery or clip for a visible or felt change.
- A golden screenshot updated without an explained, approved reason.
- New content without a line in `assets-src/SOURCES.md` or failing the asset lint.

## Owner review jumps

Every open request to look, play or listen needs a one-click jump in Debug → REVIEW before asking the owner. Add one ready preset per spot in `src/game/contracts/reviews.ts`, with the decision or bead, a plain instruction, seed, place, level, gear and any encounter setup. Include the direct link and comparison controls when applicable. Remove it when decided. Never load, change or save the owner's roster, settings or progress. Keep the temporary label and exit. Exercise every jump and check storage isolation. Keep unfinished proposals out of the tab.
