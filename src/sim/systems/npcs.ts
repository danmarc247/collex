import { operatorRoutes } from '../level';
import { fieldEncountersFor } from '../npc/fieldEncountersFor';
import { createHubNpcSim, stepHubNpcs, syncHubNpcPostFinaleMode } from '../npc/hubNpcs';
import { advanceCrew, advanceOperator, createCrew, createRoute, face } from '../npc/routines';
import type { SceneId } from '../world/actions';
import { stepFieldEncounters } from '../world/fieldEncounters';
import { walkable } from '../world/nav';
import { createSense, hearEvent, seeStep } from '../world/perception';
import { Clock, Npc, Player, Position, Run } from '../world/traits';

import { must, type NpcRuntime, type SimInternal } from './internal';

export function resetNpcs(sim: SimInternal, scene: SceneId) {
  for (const e of [...sim.world.query(Npc)]) e.destroy();
  sim.fieldEncounters = fieldEncountersFor(scene, sim.level);
  sim.npcs = undefined;
  if (scene !== 'hub' && !sim.fieldEncounters) return;
  const routes = operatorRoutes(sim.level);
  const hub =
    scene === 'hub'
      ? createHubNpcSim(sim.level.seed, {
          quartermaster: routes.quartermaster.home,
          optics_tech: routes.optics_tech.home,
          telemetry_archivist: routes.telemetry_archivist.home,
        })
      : undefined;
  const crew = hub ? createCrew(must(sim.world.get(Clock)).seed, sim.level.start) : [];
  const isFree = (x: number, z: number) => walkable(sim.nav, x, z);
  sim.npcs = { crew, hub, isFree, actors: new Map(), sounds: [] };
  if (hub)
    for (const op of hub.operators) {
      op.sense = createSense();
      op.route = createRoute(routes[op.id]);
    }
  sync(sim, sim.npcs);
}
function sync(sim: SimInternal, r: NpcRuntime) {
  let order = 0;
  function write(actor: {
    id: string;
    x: number;
    z: number;
    state: string;
    cursor?: number;
    route?: { cursor: number; away: boolean; block: string; returning: boolean };
    facingYaw?: number;
    callsign?: string;
    sense?: { awareness: number; startle: number };
  }) {
    const { id, x, z, state } = actor;
    const data = {
      order: order++,
      id,
      x,
      z,
      state: actor.route?.away ? (actor.route.returning ? 'walk' : actor.route.block) : state,
      cursor: actor.route?.cursor ?? actor.cursor ?? 0,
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
  for (const c of r.crew) write(c);
  if (sim.fieldEncounters) {
    for (const box of sim.fieldEncounters.intercoms) write(box);
    for (const mechanic of sim.fieldEncounters.mechanics) write(mechanic);
  }
}

export function npcStep(sim: SimInternal, panel?: string | null) {
  const r = sim.npcs;
  if (!r || !sim.player) return;
  const { x, z } = must(sim.player.get(Position));
  for (const event of sim.events) r.sounds.push(event);
  if (r.hub) {
    for (const op of r.hub.operators) {
      const previousYaw = op.facingYaw;
      advanceOperator(op, must(op.route), r.hub.tick + 1, x, z, panel);
      const sense = must(op.sense);
      seeStep(sense, { x: op.x, z: op.z, yaw: op.facingYaw }, x, z, sim);
      for (const event of r.sounds) hearEvent(sense, op, event, false, sim);
      // Apply one turn limit even when route steering and a sound compete.
      if (op.route?.away && sense.listening)
        face(op, Math.atan2(sense.heardX - op.x, sense.heardZ - op.z), previousYaw);
    }
    const ending = sim.storyEnding?.();
    if (ending)
      syncHubNpcPostFinaleMode(r.hub, {
        ending,
        seenBeatIds: sim.seenBeatIds ?? [],
        hubDepth: must(sim.world.get(Run)).depth,
      });
    stepHubNpcs(r.hub, x, z);
    for (const c of r.crew) {
      seeStep(c.sense, { x: c.x, z: c.z, yaw: c.facingYaw }, x, z, sim);
      for (const event of r.sounds) hearEvent(c.sense, c, event, true, sim);
      advanceCrew(c, { x, z }, r.isFree);
    }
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
