import { resolveTileset, SECTORS } from '../../../shared/tilesets';
import type { Level } from '../../../sim/level';
import { readGround, type Spot } from '../level/litter/ground';
import { EXTRA_ANIM } from './anim-table';
import type { CastMember } from './castMember';

// Projection hands, furnace tenders, lens fitters, surveyors and signal repair.
export const uniforms = [
  { body: 0x202126, plate: 0x897365, optic: 0x9bc7ce, bulk: 0.93 },
  { body: 0x27232a, plate: 0xab5635, optic: 0xffcb78, bulk: 1.13 },
  { body: 0x24212c, plate: 0x76618c, optic: 0xffb6cf, bulk: 0.86 },
  { body: 0x383c46, plate: 0xb6b8bf, optic: 0x8bcbd9, bulk: 0.98 },
  { body: 0x202427, plate: 0x536875, optic: 0xe9a46e, bulk: 1.04 },
] as const;
const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export function crewFor(level: Level): CastMember[] {
  const hub = level.theme === 'hub';
  const id = hub ? resolveTileset(level).id : (level.zoneId ?? level.tilesetId);
  const crew = SECTORS.findIndex((s) => s.hub === id || s.zones.some((z) => z === id));
  if (crew < 0) return [];
  if (!hub && (level.depth !== 1 || (level.seed >>> 0) % 5 !== 0)) return [];
  const floor = readGround(level);
  const avoid = [level.start, level.exit, ...level.stations, ...level.spawns];
  const result: CastMember[] = [];
  // Stand at the edge of a work site, looking into it. No entity, collider or interaction.
  const props = level.props;
  for (let i = 0; i < props.length; i++) {
    const p = props[(i + (level.seed >>> 0)) % props.length];
    if (!p) continue;
    for (let turn = 0; turn < (hub ? 24 : 8); turn++) {
      const angle = ((p.rot * 2 + turn) * Math.PI) / 4;
      const reach = 1.65 + Math.floor(turn / 8) * 1.12;
      const point = { x: p.x + reach * Math.sin(angle), z: p.z + reach * Math.cos(angle) };
      if (!hub && level.spawns.some((a) => a.kind === 'understudy' && distance(point, a) < 20)) continue;
      if (!floor.open(point.x, point.z) || floor.wallGap(point.x, point.z) < 0.68) continue;
      if (
        avoid.some((a) => distance(point, a) < (hub ? 3 : 6)) ||
        props.some((a) => distance(point, a) < 1.25) ||
        level.obstacles?.some((a) => distance(point, a) < a.radius + 0.65) ||
        result.some((a) => distance(point, a) < 3.8)
      )
        continue;
      result.push({
        ...point,
        angle: angle + Math.PI,
        crew,
        visitor: !hub,
        role: 'actor',
        loop: EXTRA_ANIM.standing,
        aside: '',
        period: 1,
        phase: 0,
      });
      break;
    }
    if (result.length === (hub ? 3 : 1)) break;
  }
  return result;
}

export function nearBoss(
  at: Spot,
  row: { enemy: { kind?: string }; position: { x?: number; z?: number } },
): boolean {
  return (
    row.enemy.kind === 'understudy' &&
    Math.hypot((row.position.x ?? 0) - at.x, (row.position.z ?? 0) - at.z) < 20
  );
}
