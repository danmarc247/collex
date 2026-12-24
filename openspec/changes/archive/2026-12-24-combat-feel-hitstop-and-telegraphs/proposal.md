# Proposal: Combat Feel, Hitstop, and Telegraphs

## Why
Hit-stop, remembered inputs and attack warnings make fights readable. With reduced motion on, shake and hit-stop already stopped, but the attack marks went on crawling, pulsing and flashing.

## What Changes
1. **Event hit-stop**: the game loop applies the shared event table and leaves the fixed simulation steps unchanged.
2. **Remembered inputs**: attack taps and dodges pressed during a swing are not lost.
3. **Still attack marks**: with *Reduced motion* or *Reduce flashing* on, floor marks and boss lines fill up without moving stripes, pulse, rotation or strike flash.

## Out of Scope
- Changes to damage, warning times or shake values.
- A second camera impulse beside the approved shake (see design.md).
- New weapon models or sound packs, multiplayer.

## Rules & Dependencies
- [AGENTS.md](../../../../AGENTS.md). Builds on the specs `feedback-effects`, `attack-intent`, `animated-mesh-lines-telegraphs` and `photosensitive-safety`.
