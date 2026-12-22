## Context

Outpost-04 renders both roaming crew and operators beside stations.

## Decisions

Pick against visible character bodies using the mouse ray. Reuse station orders so dialogue, services and movement stay consistent. A station remains a stable destination as its operator moves. Ambient crew have no conversation. Keep hover independent of label mode.

## Risks / Trade-offs

Approximate body bounds avoid testing every triangle. Preserve enemy and shift-attack priority.
