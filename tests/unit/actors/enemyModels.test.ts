import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENEMY_ARCHETYPE_GLBS, enemyGlbFor } from '../../../src/game/view/actors/enemyModels';
import { TILESET_IDS } from '../../../src/game/view/level/tilesets';
import { ENEMY_KINDS } from '../../../src/sim/level/schema';

describe('Enemy Models Registry', () => {
  it('contains exactly 17 enemy ARCHETYPE GLBs and all files exist on disk', () => {
    const keys = Object.keys(ENEMY_ARCHETYPE_GLBS);
    expect(keys.length).toBe(17);

    for (const [_key, arch] of Object.entries(ENEMY_ARCHETYPE_GLBS)) {
      expect(arch.filename).toBeDefined();
      expect(arch.path.startsWith('/assets/enemies/')).toBe(true);
      const diskPath = path.resolve(process.cwd(), 'public', arch.path.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Expected ${arch.filename} to exist at ${diskPath}`).toBe(true);
    }
  });

  it('resolves every (tileset, kind) pair to a valid existing .glb path', () => {
    for (const tileset of TILESET_IDS) {
      for (const kind of ENEMY_KINDS) {
        const glbPath = enemyGlbFor(tileset, kind);
        expect(glbPath).toBeTypeOf('string');
        expect(glbPath.startsWith('/assets/enemies/')).toBe(true);

        const diskPath = path.resolve(process.cwd(), 'public', glbPath.replace(/^\//, ''));
        expect(
          fs.existsSync(diskPath),
          `Tileset '${tileset}' + kind '${kind}' resolved to missing GLB: ${glbPath}`,
        ).toBe(true);
      }
    }
  });
});
