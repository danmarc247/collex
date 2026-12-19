# ADR-0002 — Keep verification evidence separate from policy decisions

Recorded 2026-12-19 for the implementation in `ac0ebc3`. Enforcement remains advisory.

The impact collector originally emitted a module-to-test map. Rego expected a list of
test files and their loaded modules. All native policy tests passed while 141 recorded
HUD and view consumers lost their unit-test selection.

Validate both boundaries with the checked-in JSON schemas. Preserve actual static
edges, record runtime observations separately and report incomplete evidence. Leave
the decision about applicable checks to OPA. Keep existing CI gates independent of
the recommendation until the owner reviews measured disagreements.

The cost is an extra source scan and conservative selection on a cold or stale cache.
The [workflow tests](../../../tests/unit/workflow/impactPlan.test.ts) exercise this
contract. The [operating guide](../dependency-aware-verification.md) explains how
to reproduce a plan. The decision does not establish semantic coverage of game rules.
