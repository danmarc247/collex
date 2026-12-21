# Design: Missing Core Test Coverage & Spec Traceability Hygiene

- Each new unit test file targets deterministic pure behavior (projectile arcs/piercing/prop impacts, debug command parsing & execution, headless audio player state transitions, Outpost IV/V hub walkability & adapter state).
- Archive completed OpenSpec changes using `npx openspec archive <name> --skip-specs --yes`, then update/fix the 26 new traceability regressions and refresh `engineering/evidence/trace-baseline.json` only after genuine fixes are verified.
