/** Review jumps for the way figures move: K-04 alone, against one of the most common enemy, and among six. */
import { toughenEnemies } from '../../sim/debugLastingSkills';
import { lineUp } from '../../sim/debugLineUp';
import { noActions } from '../../sim/world/actions';
import { walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';
import { resolveLandmarkPlacement } from '../view/level/stations/landmarkAnchor';

type Spot = { x: number; z: number };
/** Metres: grid of the search, floor that must be open around, nearest lamp or object, reach of a lamp's light,
 * and way to the gate, which is lined with bars of light. */
const OPEN = { grid: 0.75, floor: 4, clear: 3.2, lamp: 5, gate: 16 } as const;
/** The jumps in which the figures need the open floor for themselves. */
const ALONE: ReadonlySet<string> = new Set([
  'motion-hero',
  'motion-duel',
  'motion-boss',
  'motion-baton',
  'motion-shotgun',
  'motion-rifle',
]);
type Crew = { kind: 'standin' | 'understudy' | 'drone' | 'heretic'; count: number; radius: number };
/** One boss or one body, in its own Zone (reviewsMotionCast.ts). */
const isCast = (id: string) => /^motion-(boss|body)-/.test(id);
const isBoss = (id: string) => id.startsWith('motion-boss');
const BODY_KIND = {
  'motion-body-hand': 'standin',
  'motion-body-usher': 'standin',
  'motion-body-fork': 'drone',
  'motion-body-prism': 'drone',
  'motion-body-weaver': 'drone',
  'motion-body-arbiter': 'heretic',
} as const satisfies Partial<Record<Review['id'], Crew['kind']>>;
const crewOf = (id: Review['id']): Crew | undefined => {
  if (isBoss(id)) return { kind: 'understudy', count: 1, radius: 5 };
  const kind = BODY_KIND[id as keyof typeof BODY_KIND];
  return kind ? { kind, count: 1, radius: 4 } : CREW[id];
};
const CREW: Partial<Record<Review['id'], Crew>> = {
  'motion-duel': { kind: 'standin', count: 1, radius: 4 },
  'motion-fight': { kind: 'standin', count: 6, radius: 5 },
};
/** The bare hammer of level 5 deals 38, 38 and 42: the enemy of the duel falls to the third blow. */
const DUEL_HP = 100;
/** A body of a later Zone survives a few blows, so that its hits are seen too. */
const BODY_HP = 420;
/** It comes from the right of the picture, so that neither figure hides the other. */
const DUEL_FROM = { standin: [3.2, -3.2], drone: [3.2, -3.2], heretic: [3.2, -3.2] } as const;
/** The boss is far taller, so it stands farther off. */
const BOSS_FROM = { understudy: [3.9, -3.9] } as const;

/** The best lit place with open floor all round and nothing between the figures and the camera. */
export function spotInTheOpen(sim: Sim, id: Review['id']): Spot | undefined {
  if (!ALONE.has(id) && !isCast(id) && id !== 'arsenal-support' && !id.startsWith('ranks-')) return;
  const { level, nav } = sim;
  const landmark = resolveLandmarkPlacement(level);
  const things: Spot[] = [
    ...level.props,
    ...level.lights,
    ...level.stations,
    ...(landmark ? [landmark] : []),
  ];
  const towards = { x: Math.sin(CAMERA.azimuth), z: Math.cos(CAMERA.azimuth) };
  const free = (at: Spot) => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      for (const far of [OPEN.floor / 2, OPEN.floor])
        if (!walkable(nav, at.x + Math.cos(a) * far, at.z + Math.sin(a) * far)) return false;
    }
    if (Math.hypot(level.exit.x - at.x, level.exit.z - at.z) < OPEN.gate) return false;
    return things.every((t) => {
      const [x, z] = [t.x - at.x, t.z - at.z];
      const near = x * towards.x + z * towards.z;
      const aside = Math.abs(x * towards.z - z * towards.x);
      // What stands on the camera's side hides the figures from farther away.
      return Math.hypot(x, z) > OPEN.clear && !(near > 0 && near < OPEN.clear * 2 && aside < OPEN.clear / 2);
    });
  };
  const light = (at: Spot) =>
    level.lights.reduce(
      (sum, l) => sum + l.intensity / (1 + ((l.x - at.x) ** 2 + (l.z - at.z) ** 2) / OPEN.lamp ** 2),
      0,
    );
  let best: Spot | undefined;
  let most = 0;
  const { start } = level;
  for (let x = start.x - 60; x < start.x + 60; x += OPEN.grid)
    for (let z = start.z - 60; z < start.z + 60; z += OPEN.grid) {
      const at = { x, z };
      if (!walkable(nav, x, z)) continue;
      const lit = light(at);
      if (lit > most && free(at)) [best, most] = [at, lit];
    }
  return best;
}

/** The Zone is empty already: its gate opens beside whoever clears it, so K-04 moves here after that. */
export function prepareMotionReview(sim: Sim, id: Review['id']): void {
  const crew = crewOf(id);
  if (!crew) return;
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [{ type: 'spawn_enemy', ...crew }],
  });
  if (isBoss(id)) {
    toughenEnemies(sim);
    lineUp(sim, BOSS_FROM);
  } else if (id === 'motion-duel' || isCast(id)) {
    toughenEnemies(sim, id === 'motion-duel' ? DUEL_HP : BODY_HP);
    lineUp(sim, DUEL_FROM);
  }
}
