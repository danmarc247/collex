/** Every body and weapon the game can ask for exists (openspec/specs/world-look). */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { CHARACTERS } from '../../../src/engine/assets/manifest';
import { BOSS_MODELS } from '../../../src/game/view/actors/bossSpecs';
import { kitsOfZone } from '../../../src/game/view/actors/kits/table';
import { ENEMY_MESH } from '../../../src/game/view/actors/tuning';
import { ENEMY_WEAPONS, PLAYER_WEAPONS } from '../../../src/game/view/actors/weapons';
import { TILESET_IDS } from '../../../src/game/view/level/tilesets';
import type { EnemyKind } from '../../../src/sim/level';
import { ENEMY_STATS } from '../../../src/sim/tuning';

const PUBLIC = resolve(import.meta.dirname, '../../../public');

test('Bodies and weapons: every tileset and enemy kind has a model, and no table names a missing file', () => {
  const missing: string[] = [];
  const need = (pair: string, file: string) => {
    if (!existsSync(resolve(PUBLIC, file))) missing.push(`${pair}: ${file}`);
  };
  const kinds = Object.keys(ENEMY_STATS) as EnemyKind[];
  for (const tileset of TILESET_IDS)
    for (const kind of kinds) {
      const kit = kitsOfZone(tileset)?.[kind];
      if (kit) need(`${tileset}/${kind}`, `assets/enemies/parts/${kit}.glb`);
      // A drone without a kit is a chassis built in code: it has no file.
      else if (kind !== 'drone') need(`${tileset}/${kind}`, CHARACTERS[ENEMY_MESH[kind]].file);
    }
  const bosses = new Set(Object.values(BOSS_MODELS).map((spec) => spec.glbPath));
  for (const file of bosses) need('boss', file.replace(/^public\//, ''));
  expect(missing).toEqual([]);
  expect(bosses.size).toBe(6);

  // Weapon models are built in code.
  const weapons = Object.values(PLAYER_WEAPONS);
  expect(weapons).toHaveLength(5);
  for (const make of [...weapons, ...Object.values(ENEMY_WEAPONS)])
    expect(make?.().getAttribute('position').count).toBeGreaterThan(0);
});
