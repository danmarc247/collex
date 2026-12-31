import { expect, test } from 'vitest';
import { createWearMask } from '../../../../src/game/view/level/floor/wearMask';
import { keepClear } from '../../../../src/game/view/level/litter/keepClear';
import { LITTER, partsOf } from '../../../../src/game/view/level/litter/litterTable.data';
import { buildPart } from '../../../../src/game/view/level/litter/parts';
import { placeLitter } from '../../../../src/game/view/level/litter/placeLitter';
import { SECTORS } from '../../../../src/shared/tilesets';
import { worldToHex } from '../../../../src/sim/core';
import { destroySim } from '../../../../src/sim/create';
import { Tile } from '../../../../src/sim/level';
import { deploySector1Zone } from '../../../../src/sim/systems/flow/sector1/deploy';
import { zoneSim } from './zoneSims';

test.each([
  ['corroded_noir', 1],
  ['corroded_noir', 2],
  ['corroded_noir', 3],
  ['subdeck_media', 1],
  ['cyanotype_vault', 1],
] as const)('%s floor %i keeps the whole rotated litter model on the deck', (id, floorIndex) => {
  const sim = zoneSim('corroded_noir');
  expect(deploySector1Zone(sim, id, { floorIndex, ignoreZoneLocks: true }).currentFloor).toBe(floorIndex);
  checkDeck(id, sim);
});

test.each(
  SECTORS.slice(1)
    .flatMap((s) => s.zones)
    .filter((id): id is keyof typeof LITTER => id in LITTER),
)('%s keeps rotated parts on the floor', (id) => checkDeck(id, zoneSim(id)));

function checkDeck(id: keyof typeof LITTER, sim: ReturnType<typeof zoneSim>) {
  const row = LITTER[id];
  const models = new Map(partsOf(row).map(([id, paint]) => [id, buildPart(id, paint)]));
  try {
    const level = sim.level;
    const { pieces } = placeLitter(level, row, keepClear(sim));
    expect(pieces.length).toBeGreaterThan(0);
    const clipped = pieces.filter((p) => {
      const position = models.get(p.part)?.getAttribute('position');
      if (!position) throw new Error('Missing part');
      const c = Math.cos(p.yaw) * p.scale,
        s = Math.sin(p.yaw) * p.scale;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i),
          z = position.getZ(i);
        const { col, row } = worldToHex(p.x + c * x + s * z, p.z + c * z - s * x);
        if (level.tiles[row * level.w + col] !== Tile.FLOOR) return true;
      }
      return false;
    });
    expect(clipped.length).toBe(0);
  } finally {
    for (const geometry of models.values()) geometry.dispose();
    destroySim(sim);
  }
}

test('traffic cannot bleed back under solid props on the last Corroded Noir floor', () => {
  const sim = zoneSim('corroded_noir');
  try {
    expect(deploySector1Zone(sim, 'corroded_noir', { floorIndex: 3 }).currentFloor).toBe(3);
    const mask = createWearMask(sim.level);
    const { width, height, data } = mask.texture.image as { width: number; height: number; data: Uint8Array };
    mask.texture.dispose();
    for (const prop of sim.level.props) {
      if (!prop.solid) continue;
      const x = Math.floor((prop.x / mask.worldW) * width);
      const y = Math.floor((prop.z / mask.worldH) * height);
      const offset = (y * width + x) * 4;
      expect(data[offset], prop.kind).toBeLessThan(64);
      expect(data[offset + 1], prop.kind).toBeGreaterThan(160);
    }
  } finally {
    destroySim(sim);
  }
});
