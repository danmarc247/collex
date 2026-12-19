import { describe, expect, test } from 'vitest';
import { buildDeployUrl, formatZoneTag, hexCss, sceneForInstallment } from '../../../src/game/hud/worldMap';
import { INSTALLMENTS, TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';

describe('World Sector Atlas — Installments, Outposts, and Zones census', () => {
  test('contains exactly 5 Installments, 5 Outpost hubs, and 16 combat Zones', () => {
    expect(INSTALLMENTS).toHaveLength(5);
    expect(INSTALLMENTS.map((i) => i.installment)).toEqual([1, 2, 3, 4, 5]);

    const outposts = INSTALLMENTS.map((i) => i.hub);
    const zones = INSTALLMENTS.flatMap((i) => [...i.zones, ...(i.finale ? [i.finale] : [])]);

    expect(outposts).toHaveLength(5);
    expect(new Set(outposts).size).toBe(5);

    expect(zones).toHaveLength(16);
    expect(new Set(zones).size).toBe(16);

    // Outposts and Zones are strictly disjoint and cover all 21 tileset IDs.
    for (const hub of outposts) {
      expect(zones).not.toContain(hub);
    }
    expect(outposts.length + zones.length).toBe(Object.keys(TILESETS).length);

    // Installments I–IV have 3 zones and no finale; Installment V has 3 zones + 1 finale.
    for (const inst of INSTALLMENTS) {
      expect(inst.zones).toHaveLength(3);
      if (inst.installment === 5) {
        expect(inst.finale).toBe('wet_room_finale');
      } else {
        expect(inst.finale).toBeUndefined();
      }
    }
  });

  test('every Outpost and Zone resolves in TILESETS and every Zone has a named Sector Boss', () => {
    for (const inst of INSTALLMENTS) {
      const hubSpec = TILESETS[inst.hub];
      expect(hubSpec).toBeDefined();
      expect(hubSpec.id).toBe(inst.hub);
      expect(hubSpec.label.length).toBeGreaterThan(0);

      const allZones: TilesetId[] = [...inst.zones, ...(inst.finale ? [inst.finale] : [])];
      for (const zid of allZones) {
        const ts = TILESETS[zid];
        const eco = TILESET_ECOLOGIES[zid];
        expect(ts).toBeDefined();
        expect(ts.id).toBe(zid);
        expect(ts.label.length).toBeGreaterThan(0);
        expect(ts.floorMode.length).toBeGreaterThan(0);
        expect(eco).toBeDefined();
        expect(eco?.boss.name.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('World Sector Atlas — deploy URL generation', () => {
  test('maps Installment index to the expected scene id', () => {
    expect(sceneForInstallment(1)).toBe('tenement');
    expect(sceneForInstallment(2)).toBe('foundry');
    expect(sceneForInstallment(3)).toBe('stacks');
    expect(sceneForInstallment(4)).toBe('stacks');
    expect(sceneForInstallment(5)).toBe('stacks');
  });

  test('sets scene and tileset from an empty query string', () => {
    const url = buildDeployUrl('', 'tenement', 'corroded_noir');
    expect(url).toBe('?scene=tenement&tileset=corroded_noir');
  });

  test('preserves unrelated query parameters such as seed and forceWebGL', () => {
    const url = buildDeployUrl('?seed=7&forceWebGL=1', 'stacks', 'polarized_prism');
    const params = new URLSearchParams(url);
    expect(params.get('seed')).toBe('7');
    expect(params.get('forceWebGL')).toBe('1');
    expect(params.get('scene')).toBe('stacks');
    expect(params.get('tileset')).toBe('polarized_prism');
  });

  test('replaces existing scene and tileset parameters without duplication', () => {
    const url = buildDeployUrl('?scene=tenement&tileset=corroded_noir&seed=42', 'hub', 'hub_foundry');
    const params = new URLSearchParams(url);
    expect(params.getAll('scene')).toEqual(['hub']);
    expect(params.getAll('tileset')).toEqual(['hub_foundry']);
    expect(params.get('seed')).toBe('42');
  });

  test('generates valid deployment URLs for all 5 Outposts and 16 Zones', () => {
    for (const inst of INSTALLMENTS) {
      const hubUrl = buildDeployUrl('?seed=7', 'hub', inst.hub);
      const hubParams = new URLSearchParams(hubUrl);
      expect(hubParams.get('scene')).toBe('hub');
      expect(hubParams.get('tileset')).toBe(inst.hub);
      expect(hubParams.get('seed')).toBe('7');

      const expectedScene = sceneForInstallment(inst.installment);
      const allZones = [...inst.zones, ...(inst.finale ? [inst.finale] : [])];
      for (const zid of allZones) {
        const zoneUrl = buildDeployUrl('?seed=7', expectedScene, zid);
        const zoneParams = new URLSearchParams(zoneUrl);
        expect(zoneParams.get('scene')).toBe(expectedScene);
        expect(zoneParams.get('tileset')).toBe(zid);
        expect(zoneParams.get('seed')).toBe('7');
      }
    }
  });
});

describe('World Sector Atlas — tag and swatch formatting', () => {
  test('formatZoneTag returns FINALE, HIGH-KEY, or NOIR with FINALE taking precedence', () => {
    expect(formatZoneTag(true, false)).toBe('FINALE');
    expect(formatZoneTag(true, true)).toBe('FINALE');
    expect(formatZoneTag(false, true)).toBe('HIGH-KEY');
    expect(formatZoneTag(false, false)).toBe('NOIR');
  });

  test('classifies every Zone in INSTALLMENTS with its expected tag', () => {
    const tags = new Map<TilesetId, string>();
    for (const inst of INSTALLMENTS) {
      const allZones = [...inst.zones, ...(inst.finale ? [inst.finale] : [])];
      for (const zid of allZones) {
        tags.set(zid, formatZoneTag(zid === inst.finale, TILESETS[zid].whiteMode));
      }
    }

    expect(tags.get('wet_room_finale')).toBe('FINALE');
    expect(tags.get('white_void')).toBe('HIGH-KEY');
    expect(tags.get('schematic_vellum')).toBe('HIGH-KEY');
    expect(tags.get('corroded_noir')).toBe('NOIR');
    expect(tags.get('polarized_prism')).toBe('NOIR');
  });

  test('hexCss formats 24-bit integer colors as zero-padded 6-digit hex strings', () => {
    expect(hexCss(0x000000)).toBe('#000000');
    expect(hexCss(0x00ff44)).toBe('#00ff44');
    expect(hexCss(0x38f2ff)).toBe('#38f2ff');
    expect(hexCss(0xffffff)).toBe('#ffffff');
  });
});
