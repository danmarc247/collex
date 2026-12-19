import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  BOSS_MODELS,
  bossSpecForInstallment,
  bossSpecForTileset,
} from '../../../src/game/view/actors/bossModels';
import { INSTALLMENTS, type InstallmentIndex, TILESET_IDS } from '../../../src/game/view/level/tilesets';

const ROOT = resolve(import.meta.dirname, '../../..');
const BOSSES_DIR = resolve(ROOT, 'public/assets/bosses');

/** Canonical `colors.accent` palette from DESIGN.md. */
const DESIGN_ACCENT_COLORS = new Set([
  0xff2442, // crimson
  0x18e0d0, // cyan
  0xd4f4ff, // iceCyan
  0xffb347, // sodiumAmber
  0xc8a258, // ochre
  0xb088ff, // ultraviolet
]);

const FORBIDDEN_THEATRICAL_TERMS = /\b(cut|take|director|audience|greenroom|stage|film|movie)\b/i;

describe('BOSS_MODELS & bossSpecForTileset', () => {
  test('every one of the 21 tilesets maps to an existing GLB in public/assets/bosses/ with valid height & DESIGN.md accent color', () => {
    expect(TILESET_IDS).toHaveLength(21);

    for (const id of TILESET_IDS) {
      const fromMap = BOSS_MODELS[id];
      const spec = bossSpecForTileset(id);
      expect(spec).toEqual(fromMap);
      expect(spec.glbPath.startsWith('public/assets/bosses/')).toBe(true);
      expect(spec.glbPath.endsWith('.glb')).toBe(true);

      const absPath = resolve(ROOT, spec.glbPath);
      expect(existsSync(absPath), `${id} missing ${absPath}`).toBe(true);

      expect(Number.isFinite(spec.targetHeight)).toBe(true);
      expect(spec.targetHeight, `${id} targetHeight`).toBeGreaterThanOrEqual(2.65);
      expect(spec.targetHeight, `${id} targetHeight`).toBeLessThanOrEqual(3.2);

      expect(
        DESIGN_ACCENT_COLORS.has(spec.accentColor),
        `${id} accentColor 0x${spec.accentColor.toString(16)}`,
      ).toBe(true);
      expect(spec.title.trim().length).toBeGreaterThan(0);
      expect(FORBIDDEN_THEATRICAL_TERMS.test(spec.title)).toBe(false);
    }
  });

  test('InstallmentIndex 1..5 and wet_room_finale cover all 6 boss GLBs on disk', () => {
    const expectedByInstallment: Record<Exclude<InstallmentIndex, 0>, string> = {
      1: 'public/assets/bosses/boss_01_ochre_sovereign.glb',
      2: 'public/assets/bosses/boss_02_cobalt_leviathan.glb',
      3: 'public/assets/bosses/boss_03_chrome_dreadnought.glb',
      4: 'public/assets/bosses/boss_04_ink_colossus.glb',
      5: 'public/assets/bosses/boss_05_masked_wraith.glb',
    };

    const usedGlbs = new Set<string>();
    for (const idx of [1, 2, 3, 4, 5] as const) {
      const spec = BOSS_MODELS[idx];
      expect(spec).toEqual(bossSpecForInstallment(idx));
      expect(spec.glbPath).toBe(expectedByInstallment[idx]);
      expect(existsSync(resolve(ROOT, spec.glbPath))).toBe(true);
      usedGlbs.add(spec.glbPath);
    }

    const finaleSpec = bossSpecForTileset('wet_room_finale');
    expect(finaleSpec.glbPath).toBe('public/assets/bosses/boss_06_pale_sovereign.glb');
    expect(BOSS_MODELS.wet_room_finale).toEqual(finaleSpec);
    expect(existsSync(resolve(ROOT, finaleSpec.glbPath))).toBe(true);
    usedGlbs.add(finaleSpec.glbPath);

    const diskGlbs = readdirSync(BOSSES_DIR)
      .filter((f) => f.endsWith('.glb'))
      .map((f) => `public/assets/bosses/${f}`)
      .sort();
    expect([...usedGlbs].sort()).toEqual(diskGlbs);
    expect(diskGlbs).toHaveLength(6);
  });

  test('every Installment hub and zone maps to its own installment boss while finale maps to Pale Sovereign', () => {
    for (const group of INSTALLMENTS) {
      const expected = BOSS_MODELS[group.installment];
      expect(bossSpecForTileset(group.hub)).toEqual(expected);
      for (const zone of group.zones) {
        expect(bossSpecForTileset(zone)).toEqual(expected);
      }
      if (group.finale) {
        expect(bossSpecForTileset(group.finale).id).toBe('boss_06_pale_sovereign');
      }
    }
  });
});
