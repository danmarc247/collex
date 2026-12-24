## Context

The running game already generates operator lines and uses sector-specific transitions.

## Goals / Non-Goals

Use existing timers and roles. Keep player resistances, boss leashes and quality settings intact.

## Decisions

Show text with the moving operator. Remove the unused field actors and resistance setter. Keep the shared attack sequencer while its phase follows the sector rules. Make the isolated post routine match live chase behavior.

Sector III and IV use their own immunity clocks and start one wave when crossing a new sector threshold. Remember the lowest transition ratio so a health rescale cannot replay the wave. The shared three-speed attack sequencer and boss display use 50 and 25 percent. The extra 75 percent transition still triggers the encounter effects. The Sector IV capstone skips that first transition.

Kroll and the intercom describe the lines going out of service. The same choice IDs and trust changes remain, and the wall models stay as scenery.

## Risks / Trade-offs

Long lines can crowd names, so wrap them. Exercise threshold crossings to guard against duplicate effects.
