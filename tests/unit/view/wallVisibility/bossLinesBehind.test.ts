import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createBossTelegraphRenderer } from '../../../../src/game/view/fx/bossTelegraphs';
import { DRAW_ORDER } from '../../../../src/game/view/wallVisibility/behindMaterials';
import { BossLinesBehind } from '../../../../src/game/view/wallVisibility/bossLinesBehind';
import { hexToWorld, worldToHex } from '../../../../src/sim/core';
import { cellIndex, type Level, Tile } from '../../../../src/sim/level';

const W = 40;
/** Open floor with one wall column at (12, 10). */
const level = { w: W, h: W, tiles: new Array(W * W).fill(Tile.FLOOR) } as unknown as Level;
const wall = worldToHex(12, 10);
level.tiles[cellIndex(level, wall.col, wall.row)] = Tile.WALL;
const post = hexToWorld(wall.col, wall.row);
const TOP = 3;

function shown(boss: ReturnType<typeof createBossTelegraphRenderer>) {
  return boss.lines.filter(({ line }) => {
    const twin = line.getObjectByName('boss_line_behind_wall');
    return twin?.visible && line.visible && line.parent?.visible;
  });
}

test('a boss line shows through a wall that covers part of it, and only then', () => {
  const boss = createBossTelegraphRenderer();
  const lines = new BossLinesBehind(boss.lines, uniform(0));
  const eye = new THREE.Vector3(post.x + 10, 12, post.z);
  lines.update(level, TOP, eye);
  expect(shown(boss)).toHaveLength(0);

  for (const pattern of ['piercing_lance', 'cleave_sweep', 'halo_charge', 'ground_fissure'] as const) {
    // The attack runs along x, right behind the post as the camera sees it.
    boss.activate(pattern, { originX: post.x - 3, originZ: post.z, angle: Math.PI / 2, rangeMeters: 6 });
    lines.update(level, TOP, eye);
    expect(shown(boss).length, pattern).toBeGreaterThan(0);
    boss.activate(pattern, { originX: post.x + 9, originZ: post.z + 20, angle: 0, rangeMeters: 4 });
    lines.update(level, TOP, eye);
    expect(shown(boss), pattern).toHaveLength(0);
  }
  boss.clear();
  lines.update(level, TOP, eye);
  expect(shown(boss)).toHaveLength(0);
});

test('the copy shares place, reveal and colour with its line and draws right after the walls', () => {
  const boss = createBossTelegraphRenderer();
  const lines = new BossLinesBehind(boss.lines, uniform(0));
  const [first] = boss.lines;
  const twin = first?.line.getObjectByName('boss_line_behind_wall') as THREE.Mesh | undefined;
  if (!first || !twin) throw Error('no copy');
  const m = twin.material as THREE.Line2NodeMaterial;
  expect(twin.geometry).toBe(first.geometry);
  expect(twin.renderOrder).toBe(DRAW_ORDER.behind);
  expect([m.depthFunc, m.depthWrite, m.transparent]).toEqual([THREE.GreaterDepth, false, false]);
  expect([m.maskNode, m.offsetNode]).toEqual([first.material.maskNode, first.material.offsetNode]);
  expect([m.worldUnits, m.linewidth]).toEqual([true, first.material.linewidth]);
  first.setColor(0x123456);
  expect(m.color.getHex()).toBe(0x123456);
  lines.dispose();
  expect(first.line.children).toHaveLength(0);
  expect(first.material.color.getHex()).toBe(0x123456);
});
