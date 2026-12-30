# Megastructures and light bars

## Why
Owner, 30 December 2026: "Monumental brutalist architecture and towering megastructures that make human figures look tiny", "bright glowing light strips, stark silhouettes". Around the playable ground there is only black today, and no straight light leads the eye. The owner added a list of three.js techniques and then: "only go modern when it makes sense", "the game looked pretty great technically", "these were just tricks and suggestions".

## What Changes
- Dense towers and slabs rise around the ground of every Zone and fade into its haze and into black.
- Each Zone gets one mass far larger than its boss.
- Straight light bars in pairs lead to the gate, and wet ground repeats them.

## Impact
Rendering only, with the renderer, tone mapping, glow and contact shade as they are. No change to the simulation, saves or balance. New capability `monolith-scale`. Not planned: screen-space reflections, a separate glow target, ray-marched fog and another tone mapping. The game already has a working answer for each, and none is worth a risk to the colours or the frame time without a visible gain.
