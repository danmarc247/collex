## Context

The HUD already projects world positions and knows the nearest usable station.

## Goals / Non-Goals

Identify services in all hubs without changing interaction or combat labels.

## Decisions

Use the shared station titles and camera projection. Test the pointer against the projected station body to keep clicks passing through to the canvas. Interactive DOM targets would intercept movement. Use the existing nearStation signal so prompts and labels agree.

## Risks / Trade-offs

Projected hit regions approximate meshes. Scale them with projected height and restrict them to the viewport.
Read visual crew anchors from the level view, keeping interaction tied to stations. Show reply instructions only while a choice is pending.
