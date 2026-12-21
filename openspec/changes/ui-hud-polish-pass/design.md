# Design: UI polish pass

## Evidence

Baseline: 27 fixture states in 5 variants (three viewports, 125 % scale, high-contrast skin) plus the real game. An automatic check counted 719 cut, off-screen, overlapping or undersized elements. The captures stay local in `review/` (gitignored).

## Ranked problems and root causes

| # | Surface | Problem | Root cause |
|---|---|---|---|
| 1 | Dock | Names cut, charges on top of cost, SKILLS outside the frame | Zone capped at 640 px, full names in 78 px slots, two readouts in one corner |
| 2 | Status chips | All 14 chips always drawn | Inline `display` beats the `[hidden]` rule |
| 3 | Top centre | Empty lower half in the clearance panel; boss panel over place name | Empty badge row still takes a gap; `position: fixed` inside a transformed zone |
| 4 | Buttons | BUY, SCRAP, filters and CLOSE oversized; focus looks like hover | `.hud .btn` outranks `.btn-small`; focus shares the hover fill |
| 5 | Title | Bottom lines cut at 720p; start unreachable at 640x360 | Fixed-height content in a clipped, non-scrolling dialog |
| 6 | Station | Panel covers minimap and subtitles; greeting touches the edge | Centred subtitles; `.hud p` reset outranks `.greeting` |
| 7 | 640x360 | Subtitles one word wide; regions collide | `100vw - 796px` is negative there |
| 8 | Inventory | Labels run together, badge over item level, comparison cut | Missing head layout, absolute badge, oversized toolbar |
| 9 | Settings, pause, gate | Browser-blue checkboxes, mixed accents, heavy white buttons | Unstyled native controls, `.btn-big` used for lists |

## Decisions

1. **Fix shared rules first.** Buttons, focus, greeting and native controls are corrected once in `hud.css`; panels inherit it.
2. **Dock text comes from Collex-v6r6.** That separate fix brings one-word labels, tooltips and a dock that fits its slots. This change keeps its labels and its e2e check and only restyles on top, within the 68 px cap.
3. **Corners have one job.** Key top left, cost top right, charges bottom right. A cooldown replaces the label.
4. **`hidden` must win.** Chip layout moves from inline styles to `hud.css`, so the global `[hidden]` rule works and fewer style writes happen per update.
5. **Top centre is a column.** Place, clearance, boss and prologue are static children of `.zone-tc`; the column order prevents overlap by construction.
6. **Hover fills, focus outlines.** Keyboard users see which one they have. The outline colour stays the skin token.
7. **Title scrolls inside its frame** and drops the decorative telemetry lines on short windows. The backdrop blur is removed: it re-samples the live canvas each frame and is barely visible at 92 % opacity.
8. **Fonts:** `index.html` asks for weight 600 of the two families already used, because the CSS uses 600 and 700 and the browser was faking bold.

## Not in this change

- HUD scaling above 1080p (`hud-viewport-scale`).
- Self-hosting the web fonts: needs new packages, owner's decision.

## Risks

- Tests pin some inline values (title padding, prologue padding, chip font sizes). These stay as they are.
