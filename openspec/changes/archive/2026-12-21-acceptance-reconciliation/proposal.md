# Proposal: P4 — OPA-Driven Acceptance Reconciliation

## Why

`scripts/evidence-reconcile.ts` currently evaluates acceptance rules in TypeScript and treats stale evidence by unticking `tasks.md` without separating historical closed implementation Beads from targeted re-verification tasks, and without delegating the acceptance verdict to OPA Rego v1.

## What Changes

1. **OPA Evidence & Acceptance Policies (`engineering/policies/evidence.rego`, `engineering/policies/acceptance.rego`):**
   - Move acceptance projection logic into Rego v1: `accepted` holds iff all linked Beads are closed, integration evidence is valid, all required scenarios are `verified`, no blocking unresolved dependencies exist, and any `manual_required` human approval is present.
2. **Targeted Re-Verification Proposal (Preserve Implementation History):**
   - When evidence expires (`stale`), reconciliation reopens OpenSpec acceptance (`[x]` → `[ ]`) while **retaining closed implementation Bead history** and proposing a targeted verification task rather than blindly reopening historical implementation Beads.
3. **Explainability CLI (`npm run evidence:explain -- <concept-or-change>`):**
   - Prints a human-readable reconciliation report showing invalidated claims, still-valid claims, exact reasons, and proposed actions.
