import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { WEAPON_GLBS } from '../../../src/game/view/actors/weaponModels';
import { WEAPON_CLASSES, type WeaponClass } from '../../../src/sim/items/types';

describe('Weapon Models Registry', () => {
  it('contains entries for all 5 WeaponClasses and all files exist on disk', () => {
    const keys = Object.keys(WEAPON_GLBS) as WeaponClass[];
    expect(keys.sort()).toEqual([...WEAPON_CLASSES].sort());

    for (const wc of WEAPON_CLASSES) {
      const model = WEAPON_GLBS[wc];
      expect(model).toBeDefined();
      expect(model.glb).toBeTypeOf('string');
      expect(model.label).toBeTypeOf('string');
      expect(model.gripOffset).toHaveLength(3);

      const diskPath = path.resolve(process.cwd(), 'public', model.glb.replace(/^\//, ''));
      expect(
        fs.existsSync(diskPath),
        `Expected weapon GLB for '${wc}' (${model.glb}) to exist at ${diskPath}`,
      ).toBe(true);
    }
  });
});
