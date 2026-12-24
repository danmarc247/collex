## Context

Collex-kue7 and Collex-0uid already have trial implementations. Review them independently before landing.

## Goals / Non-Goals

Explain the booked cost and signal rising danger. Preserve the economy and existing volume controls.

## Decisions

Read the loss booked at death, since the remaining balance cannot recover rounding. Clear it on redeploy. Use simulation ticks for the escalation interval. Keep boss announcements independent so an escalation cannot hide a phase change.

## Risks / Trade-offs

Boss cues may compete with combat. Compare at normal and reduced volume before approval. Reject or adjust either trial independently.
