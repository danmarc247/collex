/** Spec surface-harmony: furniture, fixtures and neon wear the colours of their Zone. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { TELEGRAPH } from '../../../src/game/view/fx/fx-tuning';
import { chromaOf, lightnessOf } from '../../../src/game/view/level/harmony/colour';
import { harmonise, SIGNAL } from '../../../src/game/view/level/harmony/finishes';
import { isNeon, zoneLights } from '../../../src/game/view/level/harmony/zoneLights';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { buildFixtureGeometry, FIXTURES } from '../../../src/game/view/level/lights/fixtureBuilders';
import { fieldFurniture } from '../../../src/game/view/level/props/fieldFurniture';
import { buildPropGeometry } from '../../../src/game/view/level/props/propBuilders';
import { propSpecsFor } from '../../../src/game/view/level/props/tilesetProps';
import { TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';
import { TIER_COLORS } from '../../../src/sim/items/tuning';
import { buildLevel, type LevelLight } from '../../../src/sim/level';
import { readFinishes } from '../fixtures/propFiles';

const WHITE = ['white_void', 'schematic_vellum', 'frost_monolith', 'hub_bleach'] as const;

interface Reading {
  /** Mean lightness of what does not glow, weighted by area. */
  mean: number;
  /** Share of the area that is rust, brown or orange. */
  warm: number;
  darkest: number;
}

/** Reads the finished colours triangle by triangle. */
function read(geometry: THREE.BufferGeometry, from = -Infinity): Reading {
  const position = geometry.getAttribute('position');
  const colour = geometry.getAttribute('color');
  const glow = (i: number) =>
    geometry.hasAttribute('aSurf')
      ? geometry.getAttribute('aSurf').getX(i)
      : Math.max(...[0, 1, 2].map((k) => geometry.getAttribute('aEmissive').getComponent(i, k)));
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let area = 0;
  let light = 0;
  let warm = 0;
  let darkest = 1;
  const seen = new THREE.Color();
  const hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < position.count; i += 3) {
    if (glow(i) > 0.01 || position.getY(i) < from) continue;
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const size = b.cross(c).length() / 2;
    seen.setRGB(colour.getX(i), colour.getY(i), colour.getZ(i));
    const l = lightnessOf(seen);
    seen.getHSL(hsl, THREE.SRGBColorSpace);
    area += size;
    light += l * size;
    darkest = Math.min(darkest, l);
    if (chromaOf(seen) > 0.045 && hsl.h > 0.02 && hsl.h < 0.19) warm += size;
  }
  return { mean: light / area, warm: warm / area, darkest };
}

/** Share of the area whose colour passes. */
function shareOf(geometry: THREE.BufferGeometry, passes: (c: THREE.Color) => boolean): number {
  const position = geometry.getAttribute('position');
  const colour = geometry.getAttribute('color');
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const seen = new THREE.Color();
  let [all, hit] = [0, 0];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const size = b.cross(c).length() / 2;
    all += size;
    if (passes(seen.setRGB(colour.getX(i), colour.getY(i), colour.getZ(i)))) hit += size;
  }
  return hit / all;
}

describe('Props belong to their Zone', () => {
  // Scenario: Every Zone has a palette
  test('each tileset has one palette with base, second, metal, accent and light', () => {
    expect(Object.keys(ZONE_PALETTES).sort()).toEqual([...TILESET_IDS].sort());
    for (const id of TILESET_IDS) {
      const palette = ZONE_PALETTES[id];
      for (const part of ['base', 'second', 'metal', 'accent', 'light'] as const)
        expect(palette[part], `${id}.${part}`).toBeTypeOf('number');
      expect(palette.pale, id).toBe(TILESETS[id].whiteMode);
    }
  });

  // Scenario: White Zones
  test.each(WHITE)(
    '%s has no rust, brown or orange furniture, and it is as bright as the palette',
    async (id) => {
      const palette = ZONE_PALETTES[id];
      const lightest = lightnessOf(new THREE.Color(palette.base));
      const things: [string, THREE.BufferGeometry][] = [];
      for (const [kind, model] of propSpecsFor(TILESETS[id])) {
        if (kind === 'barrel_red' || fieldFurniture.has(kind)) continue;
        things.push([model, harmonise(await readFinishes(`props/${model}.glb`), palette)]);
      }
      for (const kind of [...fieldFurniture, 'crate', 'terminal', 'dumpster', 'barrel', 'rubble'] as const)
        for (const variant of [0, 1])
          for (const compact of [false, true])
            things.push([
              `${kind}${variant}${compact ? ' compact' : ''}`,
              harmonise(buildPropGeometry(kind, variant, compact), palette),
            ]);
      expect(things.length).toBeGreaterThan(40);
      for (const [name, geometry] of things) {
        const seen = read(geometry);
        expect(seen.warm, `${name}: share of rust, brown and orange`).toBeLessThan(0.08);
        expect(seen.mean, `${name}: mean lightness`).toBeGreaterThan(0.5);
        expect(seen.mean, `${name}: mean lightness`).toBeLessThanOrEqual(lightest);
        // It still has a dark part, so that it reads as an object on a white floor.
        expect(seen.darkest, `${name}: darkest part`).toBeLessThan(lightest - 0.25);
      }
    },
  );

  // Scenario: White Zones
  test('the explosive barrel stays red in every Zone, on a body of the Zone', async () => {
    const signal = new THREE.Color(SIGNAL.explosive);
    for (const id of TILESET_IDS) {
      const model = propSpecsFor(TILESETS[id]).find(([kind]) => kind === 'barrel_red')?.[1];
      const geometry = harmonise(await readFinishes(`props/${model}.glb`), ZONE_PALETTES[id], 'explosive');
      const red = shareOf(geometry, (c) => c.r > c.g * 4 && c.r > c.b * 2.5);
      expect(red, `${id} ${model}`).toBeGreaterThan(0.2);
      expect(red, `${id} ${model}`).toBeLessThan(0.97);
    }
    expect(chromaOf(signal)).toBeGreaterThan(0.17);
  });

  test('a file in the cache keeps its colours: every level recolours its own copy', async () => {
    const file = await readFinishes('props/sump_drum.glb');
    const before = Float32Array.from(file.getAttribute('color').array);
    const zone = harmonise(file, ZONE_PALETTES.white_void);
    expect(zone).not.toBe(file);
    expect(Float32Array.from(file.getAttribute('color').array)).toEqual(before);
    expect(zone.getAttribute('position').count).toBe(file.getAttribute('position').count);
  });
});

describe('Neon lights its surroundings', () => {
  const themes = { 1: 'tenement', 2: 'foundry', 3: 'stacks', 4: 'stacks', 5: 'stacks' } as const;

  // Scenario: Hues of a Zone
  test('the lamps of a Zone use at most two hues, both from its palette', () => {
    for (const id of TILESET_IDS) {
      const palette = ZONE_PALETTES[id];
      const hub = id.startsWith('hub_') || id === 'projection_sanctuary';
      for (const theme of hub ? (['hub'] as const) : ([themes[1], themes[2], themes[3]] as const)) {
        const level = buildLevel(theme, 7, 1);
        const lit = zoneLights(level, palette);
        expect(lit.lights).toHaveLength(level.lights.length);
        const hues = new Set(lit.lights.filter((l) => isNeon(l.kind)).map((l) => l.color));
        expect(hues.size, `${id} ${theme}`).toBeLessThanOrEqual(2);
        for (const hue of hues) expect([palette.light, palette.accent]).toContain(hue);
        // Fire is no neon and stays the colour of fire. The simulation keeps its own lights.
        lit.lights.forEach((l, i) => {
          if (!isNeon(l.kind)) expect(l.color).toBe(level.lights[i]?.color);
          expect({ ...l, color: 0 }).toEqual({ ...(level.lights[i] as LevelLight), color: 0 });
        });
      }
    }
  });

  test('every lamp sits in a dark housing', () => {
    for (const id of TILESET_IDS)
      for (const kind of Object.keys(FIXTURES) as LevelLight['kind'][]) {
        if (!isNeon(kind)) continue;
        const lamp = harmonise(buildFixtureGeometry(kind), ZONE_PALETTES[id], 'housing');
        const [y, surf] = [lamp.getAttribute('position'), lamp.getAttribute('aSurf')];
        let lowest = Infinity;
        for (let i = 0; i < y.count; i++) if (surf.getX(i) > 0.01) lowest = Math.min(lowest, y.getY(i));
        // The housing is what surrounds the light. The stand below it belongs to the furniture.
        expect(read(lamp, lowest - 0.2).mean, `${id} ${kind}`).toBeLessThan(0.42);
      }
  });
});

describe('Signals stay on top', () => {
  test('no neon is as saturated as an attack warning or a coloured loot tier', () => {
    const loud = [TELEGRAPH.color, ...Object.values(TIER_COLORS)]
      .map((hex) => chromaOf(new THREE.Color(hex)))
      .filter((c) => c > 0.05);
    const least = Math.min(...loud);
    for (const id of TILESET_IDS)
      for (const part of ['light', 'accent'] as const)
        expect(chromaOf(new THREE.Color(ZONE_PALETTES[id][part])), `${id}.${part}`).toBeLessThan(least);
  });
});
