import { destroyLocalSession, localSession, startLocalSession } from '../../src/game/contracts/simTransport';
import { parseSave } from '../../src/sim/save';
import { noActions } from '../../src/sim/world/actions';
import { FINALE_ZONE, ROUTE, saveAt } from '../unit/fixtures/campaignRoute';

/** The same save and input fixtures run in Node and Chromium, including a real serialization boundary. */
export function sessionCheckpoints() {
  const checkpoints = [];
  for (const stop of ROUTE) {
    const zones = stop.zones.map((zone) => zone.id);
    if (!stop.next) zones.push(FINALE_ZONE);
    for (const [cleared, zoneId] of zones.entries()) {
      const initial = startLocalSession({
        seed: 7,
        scene: 'hub',
        depth: stop.depth,
        save: saveAt(stop.depth, { cleared, level: 30 }),
      });
      const save = parseSave(JSON.parse(JSON.stringify(localSession(initial).save())));
      destroyLocalSession(initial);
      if (!save) throw Error(`Could not reload ${zoneId}`);
      const sim = startLocalSession({ seed: 7, scene: 'hub', depth: stop.depth, save });
      try {
        const session = localSession(sim);
        session.dispatchCommand(
          zoneId === FINALE_ZONE
            ? { type: 'deploy_finale', knowledge: 90, chapter15Told: true, chapterTold: false }
            : { type: 'deploy_zone', zoneId },
        );
        const events: string[] = [];
        for (let i = 0; i < 3; i++) {
          for (const event of session.stepFrame(noActions())) events.push(event.type);
        }
        const frame = session.getWorldSnapshot();
        if ((frame.zoneId ?? frame.tilesetId) !== zoneId)
          throw Error(
            'Rejected ' +
              zoneId +
              ' at ' +
              frame.zoneId +
              ' tileset ' +
              frame.tilesetId +
              ' ' +
              frame.run?.scene,
          );
        checkpoints.push({
          zoneId,
          tick: frame.tick,
          enemies: frame.enemies.length,
          events,
          level: session.getHudSnapshot().level,
        });
      } finally {
        destroyLocalSession(sim);
      }
    }
  }
  return checkpoints;
}

// Seed 7 with the fixed Corroded Noir layout, three ticks after deployment. Node and Chromium must agree on every checkpoint.
// Rigged offers hold their ambush back until the item is taken.
export const expectedSessionCheckpoints = [
  196, 196, 190, 198, 197, 195, 196, 194, 197, 195, 194, 198, 197, 197, 197, 12,
].map((enemies, i) => ({
  zoneId: [...ROUTE.flatMap((stop) => stop.zones.map((zone) => zone.id)), FINALE_ZONE][i],
  enemies,
  tick: 3,
  events: ['level'],
  level: 30,
}));
