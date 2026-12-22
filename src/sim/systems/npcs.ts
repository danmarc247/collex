import type { SceneId } from '../actions';
import { createFieldEncountersSim, stepFieldEncounters } from '../npc/fieldEncounters';
import { createHubNpcSim, stepHubNpcs } from '../npc/hubNpcs';
import { createSense, hearEvent, seeStep } from '../npc/perception';
import { Npc, Player, Position } from '../traits';

import { must, type NpcRuntime, type SimInternal } from './internal';

export function resetNpcs(sim: SimInternal, scene: SceneId) {
  for (const e of [...sim.world.query(Npc)]) e.destroy();
  sim.fieldEncounters = scene === 'tenement' ? createFieldEncountersSim(sim.level.seed) : null;
  sim.npcs = undefined;
  if (scene !== 'hub' && !sim.fieldEncounters) return;
  const hub = scene === 'hub' ? createHubNpcSim(sim.level.seed) : undefined;
  sim.npcs = { hub, actors: new Map(), sounds: [] };
  if (hub) for (const op of hub.operators) op.sense = createSense();
  sync(sim, sim.npcs);
}
function sync(sim: SimInternal, r: NpcRuntime) {
  function write(actor: {
    id: string;
    x: number;
    z: number;
    state: string;
    facingYaw?: number;
    callsign?: string;
    sense?: { awareness: number; startle: number };
  }) {
    const { id, x, z, state } = actor;
    const data = {
      id,
      x,
      z,
      state,
      callsign: actor.callsign ?? '',
      yaw: actor.facingYaw ?? 0,
      awareness: actor.sense?.awareness ?? 0,
      braced: !!actor.sense?.startle,
    };
    const entity = r.actors.get(id);
    if (entity) entity.set(Npc, data);
    else r.actors.set(id, sim.world.spawn(Npc(data)));
  }
  if (r.hub) for (const op of r.hub.operators) write(op);
  if (sim.fieldEncounters) {
    for (const box of sim.fieldEncounters.intercoms) write(box);
    for (const mechanic of sim.fieldEncounters.mechanics) write(mechanic);
  }
}

export function npcStep(sim: SimInternal) {
  const r = sim.npcs;
  if (!r || !sim.player) return;
  const { x, z } = must(sim.player.get(Position));
  for (const event of sim.events) r.sounds.push(event);
  if (r.hub) {
    for (const op of r.hub.operators) {
      const sense = must(op.sense);
      seeStep(sense, { x: op.x, z: op.z, yaw: op.facingYaw }, x, z, sim);
      for (const event of r.sounds) hearEvent(sense, op, event, false, sim);
    }
    stepHubNpcs(r.hub, x, z);
  }
  if (sim.fieldEncounters)
    stepFieldEncounters(sim.fieldEncounters, {
      playerX: x,
      playerZ: z,
      playerAttacked: must(sim.player.get(Player)).attackSteps > 0,
      area: sim,
      events: r.sounds,
    });
  r.sounds.length = 0;
  sync(sim, r);
}
