import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  extractDomainCandidates,
  extractSemanticDependencies,
  querySemanticImpact,
} from '../../../scripts/semantic-deps.ts';

const tmpDirs: string[] = [];

function makeFixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-semdeps-'));
  tmpDirs.push(dir);
  return dir;
}

function writeFile(root: string, rel: string, content: string): void {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('semantic dependency tracking (scripts/semantic-deps.ts)', () => {
  it('detects ECS trait producer-to-consumer edges without direct imports and excludes self-edges', () => {
    const root = makeFixture();
    writeFile(root, 'src/sim/world/traits.ts', 'export const Health = trait({ current: 100, max: 100 });\n');
    writeFile(
      root,
      'src/sim/systems/combat.ts',
      'export function applyHit(e: any) { e.set(Health, { current: 50, max: 100 }); }\n',
    );
    writeFile(
      root,
      'src/game/hud/bars.ts',
      'export function renderHp(world: any) { for (const e of world.query(Health)) { e.get(Health); } }\n',
    );

    const edges = extractSemanticDependencies(root);
    expect(edges).toContainEqual({
      channel_kind: 'ecs_trait',
      symbol: 'Health',
      producer: 'src/sim/systems/combat.ts',
      consumer: 'src/game/hud/bars.ts',
      confidence: 'high',
    });
    expect(edges.some((e) => e.producer === e.consumer)).toBe(false);
  });

  it('links Ink story knot definitions to TypeScript runtime consumers', () => {
    const root = makeFixture();
    writeFile(root, 'story/act1.ink', '=== greet_solis ===\nWelcome back, K-04.\n-> END\n');
    writeFile(
      root,
      'src/game/hud/hubInteractionRouter.ts',
      "export function talk() { return jumpTo('greet_solis'); }\n",
    );

    const edges = extractSemanticDependencies(root);
    expect(edges).toContainEqual({
      channel_kind: 'ink_symbol',
      symbol: 'greet_solis',
      producer: 'story/act1.ink',
      consumer: 'src/game/hud/hubInteractionRouter.ts',
      confidence: 'high',
    });
  });

  it('extracts event channel and asset key edges deterministically across repeated runs', () => {
    const root = makeFixture();
    writeFile(
      root,
      'src/sim/systems/boss.ts',
      "export function fire(bus: any) { bus.emit('boss_spawned', {}); }\n",
    );
    writeFile(
      root,
      'src/engine/audio/klaxon.ts',
      "export function bind(bus: any) { bus.on('boss_spawned', () => {}); }\n",
    );
    writeFile(root, 'public/assets/bosses/boss_01.glb', 'glb-stub');
    writeFile(
      root,
      'src/game/view/actors/bossModels.ts',
      "export const BOSS_URL = 'assets/bosses/boss_01.glb';\n",
    );

    const first = extractSemanticDependencies(root);
    const second = extractSemanticDependencies(root);
    expect(first).toEqual(second);

    expect(first).toContainEqual({
      channel_kind: 'event_channel',
      symbol: 'boss_spawned',
      producer: 'src/sim/systems/boss.ts',
      consumer: 'src/engine/audio/klaxon.ts',
      confidence: 'high',
    });
    expect(first).toContainEqual({
      channel_kind: 'asset_key',
      symbol: 'assets/bosses/boss_01.glb',
      producer: 'public/assets/bosses/boss_01.glb',
      consumer: 'src/game/view/actors/bossModels.ts',
      confidence: 'high',
    });

    const impact = querySemanticImpact(first, ['src/sim/systems/boss.ts']);
    expect(impact.impactedConsumers).toEqual(['src/engine/audio/klaxon.ts']);
  });
});

it('links tuning reads to the defining module through a public re-export', () => {
  const root = makeFixture();
  writeFile(root, 'src/sim/tuning/index.ts', "export { RATING } from './tuning/progression';");
  writeFile(root, 'src/sim/tuning/progression.ts', 'export const RATING = { stillSteps: 480 };');
  writeFile(
    root,
    'src/sim/systems/player.ts',
    "import { RATING } from '../tuning';\nexport const limit = RATING.stillSteps;",
  );
  expect(extractDomainCandidates(root)).toContainEqual(
    expect.objectContaining({
      channel_kind: 'tuning_constant',
      symbol: 'RATING.stillSteps',
      producer: 'src/sim/tuning/progression.ts',
      consumer: 'src/sim/systems/player.ts',
    }),
  );
});
