import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { createRigOrbitState } from '../../../src/game/hud/character/rigViewport';
import { loadPreviewFigure, previewLevel } from '../../../src/game/hud/character/rigViewport/figure';
import { buildPreviewRig, layOutGear } from '../../../src/game/hud/character/rigViewport/model';
import { createPreviewScene } from '../../../src/game/hud/character/rigViewport/scene';
import { texturesOf } from '../../../src/game/hud/character/rigViewport/textures';
import type { HeroFigure } from '../../../src/game/view/actors/heroFile';
import { createHeroLoadout } from '../../../src/game/view/actors/heroLoadout';
import { drawnJoints, standingAt } from '../../../src/game/view/actors/heroStance';
import { setInkTier } from '../../../src/game/view/ink/look';
import { makeItem } from '../../browser/characterItem';

afterEach(() => setInkTier('low'));

/** The shipped portrait, read without a browser. */
async function portrait(): Promise<HeroFigure> {
  const doc = await (await modelReader()).read('public/assets/characters/hero/k04_portrait.glb');
  const primitive = doc.getRoot().listMeshes()[0]?.listPrimitives()[0];
  const geometry = new THREE.BufferGeometry();
  for (const [from, to, size] of [
    ['POSITION', 'position', 3],
    ['NORMAL', 'normal', 3],
    ['TEXCOORD_0', 'uv', 2],
    ['JOINTS_0', 'skinIndex', 4],
    ['WEIGHTS_0', 'skinWeight', 4],
  ] as const) {
    const source = primitive?.getAttribute(from);
    if (!source) throw new Error(`no ${from}`);
    const flat = Array.from({ length: source.getCount() }, (_, i) => source.getElement(i, [])).flat();
    geometry.setAttribute(to, new THREE.BufferAttribute(new Float32Array(flat), size));
  }
  const map = new THREE.Texture();
  return { geometry, maps: { color: map, orm: map, normal: map } };
}

// Scenario: Tier decides
test('only high and ultra devices ask for the portrait', () => {
  setInkTier('mid');
  expect(['mid', 'ultra'].map((t) => previewLevel(t as 'mid'))).toEqual(['play', 'play']);
  setInkTier('high');
  expect(['low', 'mid', 'high', 'ultra'].map((t) => previewLevel(t as 'mid'))).toEqual([
    'play',
    'play',
    'portrait',
    'portrait',
  ]);
});

// Scenario: Portrait missing
test('the figure of play stands in for a portrait that does not load', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const play = {} as HeroFigure;
  const load = vi.fn(async (level: string) => {
    if (level === 'portrait') throw Error('404');
    return play;
  });
  expect(await loadPreviewFigure('portrait', load)).toBe(play);
  expect(load.mock.calls.flat()).toEqual(['portrait', 'play']);
  warn.mockRestore();
});

describe('standing figure', () => {
  // Scenario: Gloves at the wrists
  test('gloves and boots keep their distance to the limbs when the body takes its pose', () => {
    const rig = buildPreviewRig();
    const drawn = createHeroLoadout(drawnJoints);
    const middleOf = ({ geometry, sync }: typeof drawn, kind: 'gloves' | 'boots', side: number) => {
      sync('vanguard_breacher', {});
      const from = geometry.drawRange.count;
      sync('vanguard_breacher', { [kind]: makeItem(1, { kind }) });
      const sum = new THREE.Vector3();
      const p = new THREE.Vector3();
      let n = 0;
      for (let i = from; i < geometry.drawRange.count; i++) {
        p.fromBufferAttribute(
          geometry.getAttribute('position'),
          (geometry.index as THREE.BufferAttribute).getX(i),
        );
        if (p.x * side < 0) continue;
        sum.add(p);
        n++;
      }
      return sum.divideScalar(n);
    };
    const restingAt = (name: Parameters<typeof standingAt>[0]) =>
      drawnJoints.bind[drawnJoints.i(name)] as THREE.Vector3;
    for (const [side, s] of [
      ['l', 1],
      ['r', -1],
    ] as const) {
      for (const [kind, joint] of [
        ['gloves', `wrist${side}`],
        ['boots', `lowerleg${side}`],
      ] as const) {
        const resting = middleOf(drawn, kind, s).distanceTo(restingAt(joint));
        const standing = middleOf(rig.loadout, kind, s).distanceTo(standingAt(joint));
        expect(Math.abs(standing - resting), `${kind} ${side}`).toBeLessThan(0.005);
      }
    }
    drawn.dispose();
    rig.dispose();
  });

  test('stands on the plinth inside the frame, and breathes above the hips only', async () => {
    const rig = buildPreviewRig();
    rig.setFigure(await portrait());
    const body = rig.rigGroup.getObjectByName('k04_figure') as THREE.Mesh;
    const at = body.geometry.getAttribute('position');
    const lift = body.geometry.getAttribute('lift');
    const { camera } = createPreviewScene(createRigOrbitState({ reducedMotion: true }), 280, 300);
    camera.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    let [low, extent] = [1, 0];
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i);
      low = Math.min(low, p.y);
      if (p.y < 0.6) expect(lift.getX(i)).toBe(0);
      if (p.y > 1.5) expect(lift.getX(i)).toBeGreaterThan(0.99);
      p.project(camera);
      extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y));
    }
    expect(Math.abs(low)).toBeLessThan(0.03);
    expect(extent).toBeLessThan(0.98);
    rig.dispose();
  });
});

// Scenario: Prepared figure
test('equipment laid out ahead is used once, by the next preview', () => {
  layOutGear();
  layOutGear();
  const [first, second] = [buildPreviewRig(), buildPreviewRig()];
  expect(first.loadout.geometry).not.toBe(second.loadout.geometry);
  expect(first.loadout.geometry.getAttribute('position').array).toEqual(
    second.loadout.geometry.getAttribute('position').array,
  );
  first.dispose();
  second.dispose();
});

// Scenario: Prepared figure
test('every map of the figure is found for its own upload, once, and hidden parts are left out', () => {
  const rig = buildPreviewRig();
  const map = () => new THREE.Texture({ width: 1, height: 1 } as HTMLImageElement);
  const maps = { color: map(), orm: map(), normal: map() };
  const geometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const four = geometry.getAttribute('position').count * 4;
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(four), 4));
  geometry.setAttribute(
    'skinWeight',
    new THREE.BufferAttribute(
      new Float32Array(four).map((_, i) => (i % 4 ? 0 : 1)),
      4,
    ),
  );
  rig.setFigure({ geometry, maps });
  const found = texturesOf(rig.rigGroup);
  expect(found).toEqual(expect.arrayContaining(Object.values(maps)));
  expect(new Set(found).size).toBe(found.length);
  rig.rigGroup.visible = false;
  expect(texturesOf(rig.rigGroup)).toEqual([]);
  rig.dispose();
});
