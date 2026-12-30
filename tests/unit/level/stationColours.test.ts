/**
 * openspec: asset-renewal, asset-renewal "One family", for stations: the gate and exit of every Zone and the four
 * station models of the Outposts stay inside the colours of the place they stand in.
 */
import sharp from 'sharp';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { chromaOf } from '../../../src/game/view/level/harmony/colour';
import { recolour } from '../../../src/game/view/level/harmony/finishes';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { STATION_BUILDERS } from '../../../src/game/view/level/stations/stationBuilders';
import { HUB_STATION_ASSETS } from '../../../src/game/view/level/stations/stationModels';
import { STATION_PALETTES } from '../../../src/game/view/level/stations/stationPalette';
import { TILESET_IDS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { readColours } from '../fixtures/objectColours';

/** Share of a surface that may carry the painted accent of its Zone, as for furniture (objectColours.test.ts). */
const PAINTED = 0.07;
const strength = (hex: number) => chromaOf(new THREE.Color(hex));
function limitsOf(id: TilesetId) {
  const { base, second, metal, ink, accent } = ZONE_PALETTES[id];
  const material = Math.max(...[base, second, metal, ink].map(strength)) + 0.01;
  return { material, any: Math.max(material, strength(accent) + 0.01) };
}

describe('colours of stations', () => {
  // Scenario: Object beside an enemy
  test.each(TILESET_IDS)('gate and exit in %s', (zone) => {
    const limit = limitsOf(zone);
    for (const [kind, build] of Object.entries(STATION_BUILDERS)) {
      const piece = (build as () => THREE.BufferGeometry)().toNonIndexed();
      recolour(piece, ZONE_PALETTES[zone]);
      const surf = piece.getAttribute('aSurf');
      const glow = Float32Array.from({ length: surf.count * 3 }, (_, i) =>
        surf.getX(Math.floor(i / 3)) > 0.01 ? 1 : 0,
      );
      piece.setAttribute('aEmissive', new THREE.BufferAttribute(glow, 3));
      const seen = readColours(piece, limit.material);
      expect(seen.chroma, kind).toBeLessThan(limit.material);
      expect(seen.loudShare, kind).toBeLessThan(PAINTED);
      expect(readColours(piece, limit.any).loudShare, kind).toBe(0);
    }
  });

  // Scenario: Object beside an enemy
  test('the station models, as each Outpost tints them', async () => {
    const io = await modelReader();
    const linear = (v: number) => new THREE.Color().setRGB(v / 255, 0, 0, 'srgb').r;
    const files = new Set(Object.values(HUB_STATION_ASSETS).map((spec) => spec.stationGlb));
    const outposts = ['projection_sanctuary', ...Object.keys(STATION_PALETTES)] as TilesetId[];
    for (const file of files) {
      const doc = await io.read(`public/assets/props/${file}.glb`);
      /** Colour of every seventh point of its pictures where no lamp is. */
      const surface: number[][] = [];
      for (const material of doc.getRoot().listMaterials()) {
        const [paint, light] = [material.getBaseColorTexture(), material.getEmissiveTexture()].map((t) =>
          t?.getImage(),
        );
        if (!paint || !light) throw new Error(`${file} has no pictures`);
        const { data, info } = await sharp(paint).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const lamps = await sharp(light).resize(info.width, info.height).ensureAlpha().raw().toBuffer();
        for (let at = 0; at < data.length; at += 28)
          if (Math.max(lamps[at] ?? 0, lamps[at + 1] ?? 0, lamps[at + 2] ?? 0) <= 20)
            surface.push([0, 1, 2].map((k) => linear(data[at + k] ?? 0)));
      }
      expect(surface.length, file).toBeGreaterThan(1000);
      for (const zone of outposts) {
        const tone = STATION_PALETTES[zone];
        const limit = limitsOf(zone);
        const seen = new THREE.Color();
        let [sum, loud, over] = [0, 0, 0];
        for (const [r = 0, g = 0, b = 0] of surface) {
          // As createStationMaterial mixes it (stationPalette.ts).
          const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const [x = 0, y = 0, z = 0] = [r, g, b].map((v, k) => {
            if (!tone) return v;
            let out = (v + (grey - v) * tone.grey) * (tone.tint[k] as number);
            if (tone.chalk) out += (([0.6, 0.61, 0.64][k] as number) - out) * tone.chalk;
            return Math.min(out, 0.9);
          });
          const colour = chromaOf(seen.setRGB(x, y, z));
          sum += colour;
          if (colour > limit.material) loud++;
          if (colour > limit.any) over++;
        }
        expect(sum / surface.length, `${file} in ${zone}`).toBeLessThan(limit.material);
        expect(loud / surface.length, `${file} in ${zone}`).toBeLessThan(PAINTED);
        expect(over / surface.length, `${file} in ${zone}`).toBeLessThan(0.001);
      }
    }
  });
});
