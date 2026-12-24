import { expect, test } from 'vitest';
import { createProvingReadout } from '../../src/game/hud/provingReadout';
import { createProvingFeed } from '../../src/game/hudSync/proving';
import { hexToWorld } from '../../src/sim/core';
import { sectorSeed } from '../../src/sim/level/generate';
import { labyrinthActive, labyrinthRooms } from '../../src/sim/level/labyrinth';
import { authorizeSector3Outpost3, deploySector3Zone } from '../../src/sim/systems/flow';
import { Player, Position, PrevPosition, Tactic } from '../../src/sim/world/traits';
import { spawnTacticsPack } from '../unit/fixtures/tacticsPack';
import { actions, equipWeapon, invulnerable, makeSim, must, placePlayer, run } from '../unit/sim/helpers';
import { capture } from './fixtures/captureScene';

const shots = import.meta.env.VITE_REVIEW_SHOTS;
test.skipIf(!shots)(
  'review an active cave room in the WebGL fallback',
  async () => {
    const sim = makeSim({ scene: 'tenement', seed: 3, skipPrologue: true });
    const actualSeed = sectorSeed('tenement', sim.level.seed, 0);
    expect(labyrinthActive('tenement', actualSeed)).toBe(true);
    const rooms = sim.level.rooms.filter((r) => r.kind !== 'corridor');
    const ids = labyrinthRooms(
      rooms.map((r) => ({ ...r, template: r.anchor })),
      rooms.filter((r) => r.kind !== 'combat').map((r) => r.id),
      actualSeed,
    );
    const room = rooms.filter((r) => ids.includes(r.id)).sort((a, b) => b.w * b.h - a.w * a.h)[0];

    if (!room) throw Error('Missing cave');
    const focus = hexToWorld(Math.floor(room.x + room.w / 2), Math.floor(room.y + room.h / 2));
    const actor = sim.world.queryFirst(Player);
    if (!actor) throw Error('Missing player');
    actor.set(Position, focus);
    actor.set(PrevPosition, focus);
    await capture(sim, focus, 'cave');
  },
  90000,
);

test.skipIf(!shots)(
  'review the proving bay with live hit telemetry',
  async () => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    equipWeapon(sim, 'halberd');
    const target = must(sim.provingBay?.targets[0]);
    const focus = { x: target.x - 1.4, z: target.z };
    placePlayer(sim, focus.x, focus.z);
    run(sim, actions({ attack: true, aimX: target.x, aimZ: target.z }), 30);
    expect(target.hp).toBeLessThan(target.maxHp);
    const feed = createProvingFeed().read(sim, focus, true);
    expect(feed?.totalHits).toBeGreaterThan(0);
    const card = createProvingReadout({ visible: true });
    document.body.append(card.el);
    try {
      card.update(feed);
      expect(card.isVisible()).toBe(true);
      await capture(sim, focus, 'proving-bay');
    } finally {
      card.dispose();
      card.el.remove();
    }
  },
  90000,
);

test.skipIf(!shots).each(['bloom_gallery', 'triptych_monolith', 'polarized_prism'] as const)(
  'review the deployed %s floor',
  async (zone) => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    authorizeSector3Outpost3(sim);
    expect(deploySector3Zone(sim, zone, { ignoreZoneLocks: true }).ok).toBe(true);
    run(sim, actions(), 10);
    const focus = must(must(sim.player).get(Position));
    await capture(sim, focus, zone);
  },
  90000,
);

test.skipIf(!shots)(
  'review two active packs from the tactics replay',
  async () => {
    const sim = makeSim({ scene: 'reference', seed: 7 });
    const focus = { x: 12, z: 12 };
    placePlayer(sim, focus.x, focus.z);
    invulnerable(sim);
    const pack = spawnTacticsPack(sim, focus.x, focus.z);
    run(sim, actions(), 60);
    const intents = pack.map((enemy) => must(enemy.get(Tactic)).intent);
    expect(new Set(intents).size).toBeGreaterThan(1);
    await capture(sim, focus, 'tactics');
  },
  90000,
);
