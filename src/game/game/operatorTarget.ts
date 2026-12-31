import type { Station, StationKind } from '../../sim/level';
import { crewServices, type HubCrewAnchor, type HubOperatorAnchor } from '../contracts/shiftContact';

type Point = { readonly x: number; readonly z: number };

/** Test the pointer ray from the ground to head height against each upright body. */
export function operatorTarget(
  ctx: { readonly hubCrew?: readonly HubCrewAnchor[]; readonly hubOperators?: readonly HubOperatorAnchor[] },
  stations: readonly Station[],
  eye: Point & { y: number },
  ground: Point,
): Station | null {
  if (eye.y <= 0) return null;
  const dx = (eye.x - ground.x) / eye.y;
  const dz = (eye.z - ground.z) / eye.y;
  const length2 = dx * dx + dz * dz;
  let nearest = Infinity;
  let kind: StationKind | undefined;
  let target: Point | undefined;
  const crew = ctx.hubCrew;
  const staff = ctx.hubOperators;
  const count = crew?.length ?? 0;
  for (let i = 0; i < count + (staff?.length ?? 0); i++) {
    const body = crew?.[i] ?? staff?.[i - count];
    if (!body) continue;
    const x = body.x - ground.x;
    const z = body.z - ground.z;
    const height = length2 ? Math.max(0, Math.min(1.95, (x * dx + z * dz) / length2)) : 0;
    if ((x - height * dx) ** 2 + (z - height * dz) ** 2 > 0.48 ** 2) continue;
    const distance = (body.x - eye.x) ** 2 + (body.z - eye.z) ** 2;
    if (distance >= nearest) continue;
    nearest = distance;
    target = body;
    kind = 'id' in body ? crewServices[body.id] : body.kind;
  }
  const station = kind ? stations.find((s) => s.kind === kind) : undefined;
  return station && target ? { ...station, x: target.x, z: target.z } : null;
}
