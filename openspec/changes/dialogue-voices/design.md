## Context

The same operator can appear under a job tag and a name in Ink.

## Goals / Non-Goals

Give each character a recognizable timbre without reading words or changing story timing.

## Decisions

Resolve aliases using the HUD speaker dictionary. Drive short voiced sounds from revealed graphemes and limit playback by the audio clock. Use the existing effects bus, with no second timer or speech model.

## Risks / Trade-offs

Rapid text could stack audio. Allow only one syllable at once and cancel on reveal termination.
