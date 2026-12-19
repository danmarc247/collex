# Specification-to-Test Traceability

Optional per-change artifact: `openspec/changes/<change-id>/verification.md`.

## Table Format

```markdown
| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| S-001 | tests/unit/sim/example.test.ts | Collex-123 | CI vitest pass |
| S-002 | Manual WebGPU visual inspection | Collex-124 | Owner sign-off |
```

## Automated Verification

```bash
npm run spec:trace
# or for one change:
node scripts/spec-trace-check.ts <change-id>
```

`scripts/spec-trace-check.ts` verifies:
1. Every referenced test file (`tests/...`, `src/...`, `scripts/...`) exists on disk.
2. No row uses `skipped` as valid verification evidence.
3. Textual test references alone do not satisfy acceptance; tests must execute and pass in CI or `npm run verify`.
