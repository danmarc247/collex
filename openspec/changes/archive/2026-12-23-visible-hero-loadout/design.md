## Context

K-04 has an animated field rig and a separate turntable. The simulation retains a weapon class when the hand is empty.

## Goals / Non-Goals

Project equipped slots and chassis independently on both figures. Preserve the underlying suit, movement and grips. No class restrictions, item-specific asset downloads or combat changes.

## Decisions

Use shared procedural profile details with a red Breacher shoulder guard, paired cyan Technician capacitors and an amber Marksman rangefinder. Bind armor to the animated skeleton and batch its geometry. Only refresh selection on equipment or profile changes. An explicit empty weapon slot overrides the fallback animation class.

## Risks / Trade-offs

Top-down foreshortening can hide small details. Review matched poses and check triangle counts, resource release and unchanged-frame work. Owner approval remains separate.
