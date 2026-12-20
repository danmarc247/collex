# Tasks: P3 — Verification Evidence Ledger

- [ ] 1.1 Define `engineering/schemas/claim-evidence.schema.json` with 5-part dependency digests, provenance, human approvals, and 7-state validity types
- [ ] 1.2 Implement SHA-256 dependency fingerprint calculator and 7-state derived validity evaluator in `scripts/evidence-collect.ts` (depends: 1.1)
- [ ] 1.3 Add Vitest JSON report adapter, test-only simulation observation collector (zero sim side effects), and `npm run evidence:collect` / `npm run evidence:validate` scripts (depends: 1.2)
- [ ] 1.4 Add unit tests in `tests/unit/workflow/evidenceLedger.test.ts` verifying digest invalidation, 7-state transitions, and Vitest report ingestion (depends: 1.3)
