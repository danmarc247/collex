/** Spec layer-boundaries: the shared layer rule and dependency-cruiser reject the same imports. */
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve, sep } from 'node:path';
import { expect, test } from 'vitest';
import { layerViolation } from '../../../scripts/architecture-layers';

const ROOT = resolve(import.meta.dirname, '../../..');
const HUD_DIR = join(ROOT, 'src/game/hud');
const HUD_SCREEN_MARKER = /\bcreateDialog\(\s*\{|\brole:\s*['"]dialog['"]|class:\s*['"]minimap-overlay['"]/;

function walkTs(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? walkTs(join(dir, entry.name))
        : entry.name.endsWith('.ts')
          ? [join(dir, entry.name)]
          : [],
    )
    .sort();
}

function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, (_m, pre: string) => pre);
}

interface Side {
  path?: string;
  pathNot?: string | string[];
}
const { forbidden } = createRequire(import.meta.url)('../../../.dependency-cruiser.cjs') as {
  forbidden: { name: string; from: Side; to: Side }[];
};

const LAYER_RULES = [
  'sim-no-engine-or-game',
  'engine-no-game',
  'engine-no-sim',
  'hud-no-story',
  'view-no-hud',
  'view-no-story',
  'story-no-projection',
  'hud-view-readers-only',
];

function sideMatches(side: Side, filePath: string): boolean {
  if (side.path && !new RegExp(side.path).test(filePath)) return false;
  if (side.pathNot) {
    const excluded = Array.isArray(side.pathNot) ? side.pathNot : [side.pathNot];
    if (excluded.some((pattern) => new RegExp(pattern).test(filePath))) return false;
  }
  return true;
}

function ruleMatches(ruleName: string, from: string, to: string): boolean {
  const rule = forbidden.find((entry) => entry.name === ruleName);
  expect(rule, `missing dependency-cruiser rule ${ruleName}`).toBeDefined();
  return Boolean(rule && sideMatches(rule.from, from) && sideMatches(rule.to, to));
}

function cruised(from: string, to: string): string[] {
  return forbidden
    .filter(
      (rule) =>
        LAYER_RULES.includes(rule.name) &&
        sideMatches(rule.from, `src/${from}`) &&
        sideMatches(rule.to, `src/${to}`),
    )
    .map((rule) => rule.name);
}

test.each([
  ['sim/x.ts', 'engine/x.ts', 'sim-no-engine-or-game'],
  ['sim/x.ts', 'game/x.ts', 'sim-no-engine-or-game'],
  ['engine/x.ts', 'game/x.ts', 'engine-no-game'],
  ['engine/x.ts', 'sim/x.ts', 'engine-no-sim'],
  ['game/hud/x.ts', 'game/story/x.ts', 'hud-no-story'],
  ['game/view/x.ts', 'game/hud/x.ts', 'view-no-hud'],
  ['game/view/x.ts', 'game/story/x.ts', 'view-no-story'],
  ['game/story/x.ts', 'game/hud/x.ts', 'story-no-projection'],
  ['game/story/x.ts', 'game/view/x.ts', 'story-no-projection'],
  ['game/hud/hotbar.ts', 'game/view/x.ts', 'hud-view-readers-only'],
])('%s must not import %s', (from, to, rule) => {
  expect(layerViolation(from, to)).toBeTypeOf('string');
  expect(cruised(from, to)).toEqual([rule]);
});

test.each([
  ['game/hud/debug/atlasTabs.ts', 'game/view/x.ts'],
  ['game/hud/character/rigViewport/model.ts', 'game/view/x.ts'],
  ['game/hud/hotbar.ts', 'game/contracts/index.ts'],
  ['game/view/x.ts', 'sim/level/schema.ts'],
])('%s may import %s', (from, to) => {
  expect(layerViolation(from, to)).toBeUndefined();
  expect(cruised(from, to)).toEqual([]);
});

test('hud-screens-no-cross-imports dynamically matches all HUD screen modules', () => {
  const rule = forbidden.find((entry) => entry.name === 'hud-screens-no-cross-imports');
  expect(rule).toBeDefined();
  const fromPattern = new RegExp(rule?.from.path ?? '');
  const toPattern = new RegExp(rule?.to.path ?? '');

  const dialogShell = join(HUD_DIR, 'dialog.ts');
  const allHudFiles = walkTs(HUD_DIR);
  const discoveredScreens = allHudFiles
    .filter(
      (file) => file !== dialogShell && HUD_SCREEN_MARKER.test(stripComments(readFileSync(file, 'utf8'))),
    )
    .map((file) => relative(ROOT, file).split(sep).join('/'));

  const hudRelativePaths = allHudFiles.map((file) => relative(ROOT, file).split(sep).join('/'));
  const matchedFrom = hudRelativePaths.filter((file) => fromPattern.test(file));
  const matchedTo = hudRelativePaths.filter((file) => toPattern.test(file));

  expect(discoveredScreens.length).toBeGreaterThanOrEqual(15);
  expect(discoveredScreens).toContain('src/game/hud/settings.ts');
  expect(matchedFrom).toEqual(discoveredScreens);
  expect(matchedTo).toEqual(discoveredScreens);
  expect(fromPattern.test('src/game/hud/settings.ts')).toBe(true);
  expect(toPattern.test('src/game/hud/settings.ts')).toBe(true);
  expect(fromPattern.test('src/game/hud/dialog.ts')).toBe(false);
  expect(toPattern.test('src/game/hud/dialog.ts')).toBe(false);
});

test('core-sim-no-direct-sector-hub-zone-imports guards core sim files and subfolders while allowing contracts and registration', () => {
  const rule = 'core-sim-no-direct-sector-hub-zone-imports';
  const blocked: [string, string][] = [
    ['src/sim/create.ts', 'src/sim/sectors/sector1Adapter.ts'],
    ['src/sim/step.ts', 'src/sim/systems/sector3Behaviours.ts'],
    ['src/sim/world/sim.ts', 'src/sim/enemies/act2FoundryRoster.ts'],
    ['src/sim/save.ts', 'src/sim/sectors/sector2Adapter.ts'],
    ['src/sim/save/restore.ts', 'src/sim/sectors/sector1Adapter.ts'],
    ['src/sim/save/restore.ts', 'src/sim/systems/sector2Progress.ts'],
    ['src/sim/save/parse.ts', 'src/sim/systems/act2FoundryHazards.ts'],
    ['src/sim/systems/flow.ts', 'src/sim/level/hubs/hub_foundry.ts'],
    ['src/sim/systems/flow/enterLevel.ts', 'src/sim/level/prologueCorridor.ts'],
    ['src/sim/systems/flow/enterLevel.ts', 'src/sim/sectors/sector3Adapter.ts'],
    ['src/sim/systems/flow/hubs.ts', 'src/sim/enemies/sector2Roster.ts'],
  ];
  for (const [from, to] of blocked) {
    expect(ruleMatches(rule, from, to), `${from} -> ${to} should be blocked`).toBe(true);
  }

  const allowed: [string, string][] = [
    ['src/sim/save.ts', 'src/sim/sectors/registerBuiltInSectors.ts'],
    ['src/sim/save/restore.ts', 'src/sim/content/registry.ts'],
    ['src/sim/systems/flow/enterLevel.ts', 'src/sim/systems/sectorProgress.ts'],
    ['src/sim/systems/flow/enterLevel.ts', 'src/sim/level/index.ts'],
    ['src/sim/systems/flow/enterLevel.ts', 'src/sim/enemies/index.ts'],
    ['src/sim/sectors/registerBuiltInSectors.ts', 'src/sim/sectors/sector1Adapter.ts'],
  ];
  for (const [from, to] of allowed) {
    expect(ruleMatches(rule, from, to), `${from} -> ${to} should remain allowed`).toBe(false);
  }
});

test('core-game-no-direct-sector-imports guards game/ and hudSync/ subtrees while allowing registries and contracts', () => {
  const rule = 'core-game-no-direct-sector-imports';
  const blocked: [string, string][] = [
    ['src/game/game/index.ts', 'src/game/sectors/sector1.ts'],
    ['src/game/game/loop.ts', 'src/game/sectors/sector2.ts'],
    ['src/game/game/loop.ts', 'src/sim/sectors/sector2Adapter.ts'],
    ['src/game/game/hudFrame.ts', 'src/game/sectors/sector3.ts'],
    ['src/game/hudSync/index.ts', 'src/sim/sectors/sector1Adapter.ts'],
    ['src/game/hudSync/project.ts', 'src/game/sectors/sector4.ts'],
    ['src/game/hudSync/sector2.ts', 'src/sim/sectors/sector2Adapter.ts'],
    ['src/game/hudSync/hudFrame.ts', 'src/game/sectors/sector1.ts'],
    ['src/game/game/loop.ts', 'src/sim/systems/act2FoundryHazards.ts'],
    ['src/game/hudSync/project.ts', 'src/sim/systems/sector2Progress.ts'],
    ['src/game/game/loop.ts', 'src/sim/enemies/act2FoundryRoster.ts'],
    ['src/game/game/loop.ts', 'src/sim/level/hubs/hub_foundry.ts'],
  ];
  for (const [from, to] of blocked) {
    expect(ruleMatches(rule, from, to), `${from} -> ${to} should be blocked`).toBe(true);
  }

  const allowed: [string, string][] = [
    ['src/game/game/loop.ts', 'src/game/sectors/registry.ts'],
    ['src/game/game/types.ts', 'src/sim/content/sector3Contracts.ts'],
    ['src/game/hudSync/project.ts', 'src/sim/content/registry.ts'],
    ['src/game/hudSync/minimap.ts', 'src/sim/npc/hubProgression.ts'],
    ['src/game/sectors/registry.ts', 'src/game/sectors/sector1.ts'],
    ['src/game/view/level/props/tilesetProps.ts', 'src/game/sectors/sector1.ts'],
  ];
  for (const [from, to] of allowed) {
    expect(ruleMatches(rule, from, to), `${from} -> ${to} should remain allowed`).toBe(false);
  }
});
