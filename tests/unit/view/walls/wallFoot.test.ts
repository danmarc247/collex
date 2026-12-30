/** What a wall top hides has the colour of that top: black in dark Zones, the pale backdrop in light ones. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { TILESETS, type TilesetId } from '../../../../src/game/view/level/tilesets';
import {
  createWallCapMaterial,
  createWallMaterial,
} from '../../../../src/game/view/level/walls/wallMaterial';

const map = () => new THREE.DataTexture(new Uint8Array(4), 1, 1);
const maps = { color: map(), normal: map(), orm: map(), tile: 2 } as never;
const foot = { mask: map(), level: { w: 1, h: 1 } };

/** Every constant colour that goes straight into the last mix of the material's output. */
function constants(node: THREE.Node): string[] {
  const found: string[] = [];
  node.traverse((n) => {
    const parts = (n as unknown as { nodes?: { value?: unknown }[] }).nodes;
    if (parts?.length === 3 && parts.every((p) => typeof p.value === 'number'))
      found.push(parts.map((p) => (p.value as number).toFixed(4)).join());
    const { value } = n as unknown as { value?: unknown };
    if (value instanceof THREE.Vector3 || value instanceof THREE.Color)
      found.push(
        value
          .toArray()
          .map((v) => (v as number).toFixed(4))
          .join(),
      );
  });
  return found;
}

test.each(Object.keys(TILESETS) as TilesetId[])(
  '%s: a hidden wall foot has the colour of the wall top',
  (id) => {
    const tileset = TILESETS[id];
    const [top] = constants(createWallCapMaterial(tileset).outputNode as THREE.Node);
    const wall = createWallMaterial(maps, true, tileset, false, foot);
    expect(top).toBeDefined();
    expect(constants(wall.outputNode as THREE.Node)).toContain(top);
    // No Zone with a pale backdrop keeps black tops.
    const pale = new THREE.Color(tileset.bgColor).getHSL({ h: 0, s: 0, l: 0 }).l > 0.5;
    expect(top === '0.0000,0.0000,0.0000').toBe(!pale);
  },
);
