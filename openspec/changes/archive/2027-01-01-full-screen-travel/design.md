## Context
Boot and travel currently draw different pictures on the loading worker.
## Goals / Non-Goals
Keep one full-screen design and retain the actual progress, accessibility and arrival controls.
## Decisions
Share the frame and orbital painter. Keep travel timing and smooth the footer percentage independently of the canvas.
## Risks / Trade-offs
Long destination names can cover the drawing. Bound their line length and check small windows.
