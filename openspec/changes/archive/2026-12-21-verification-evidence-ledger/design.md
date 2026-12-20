# Design: P3 — Verification Evidence Ledger

## 7-State Derived Validity Model
Historical evidence records are immutable; validity at current `HEAD` is computed deterministically:
- `verified` — passing record whose 5 dependency digests match current HEAD
- `missing` — no record exists for the claim/scenario
- `stale` — one or more dependency digests (`implementation`, `test`, `specification`, `semanticGraph`, `toolchain`) differ from current HEAD
- `failed` — latest record failed
- `inconclusive` — run did not exercise or assert the claim
- `manual_required` — claim requires owner approval and none matches current digests
- `superseded` — claim/scenario was replaced in a newer specification revision

## Test-Only Domain Observation Hook
- Optional test-only observer captures `{ test, seed, step, event, reason, before, after }` from existing `Friction` / sim events without touching production RNG or step order.
