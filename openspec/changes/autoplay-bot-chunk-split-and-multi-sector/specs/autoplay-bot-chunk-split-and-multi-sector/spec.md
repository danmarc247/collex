# Autoplay Bot Chunk Split & Multi-Sector Playthrough

## ADDED Requirements

### Requirement: Clean lazy chunk boundary for Debug Autoplay Tab
`src/game/hud/debug/autoplayTab.ts` SHALL be loaded exclusively via dynamic `import()` without static imports from `src/game/game.ts` or `src/game/hud/debugAtlas.ts`, eliminating Vite `[INEFFECTIVE_DYNAMIC_IMPORT]` warnings.

#### Scenario: Production Vite build emits zero ineffective dynamic import warnings for autoplayTab
- **WHEN** `npm run build` runs after splitting `autoplayBridge.ts` from `autoplayTab.ts`
- **THEN** Vite completes cleanly with zero `[INEFFECTIVE_DYNAMIC_IMPORT]` warnings for `autoplayTab.ts`

### Requirement: Deterministic multi-sector autoplay with hazard awareness
`src/sim/ai/autoplayBot.ts` SHALL deterministically navigate and fight in Sector 2 Foundry zones while steering around active floor hazards and reacting to boss telegraphs.

#### Scenario: Autoplay bot runs deterministically in Sector 2 Foundry without errors
- **WHEN** `runAutoplayZone` runs twice with identical seed on a Sector 2 Foundry zone
- **THEN** both runs produce identical `summaryHash`, engage enemies, and complete without throwing
