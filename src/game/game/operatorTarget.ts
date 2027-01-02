import type { Station, StationKind } from '../../sim/level';
import { crewServices, type HubCrewAnchor, type HubOperatorAnchor } from '../contracts/shiftContact';

type Point = { readonly x: number; readonly z: number };

export interface OperatorTarget extends Station {
  readonly talk: true;
  readonly resolve: () => Point | null;
}

/** Test the pointer ray from the ground to head height against each upright body. */
export function operatorTarget(
  ctx: { readonly hubCrew?: readonly HubCrewAnchor[]; readonly hubOperators?: readonly HubOperatorAnchor[] },
  stations: readonly Station[],
  eye: Point & { y: number },
  ground: Point,
): OperatorTarget | null {
  if (eye.y <= 0) return null;
  const dx = (eye.x - ground.x) / eye.y;
  const dz = (eye.z - ground.z) / eye.y;
  const length2 = dx * dx + dz * dz;
  let nearest = Infinity;
  let kind: StationKind | undefined;
  let target: Point | undefined;
  let crewId: HubCrewAnchor['id'] | undefined;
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
    if ('id' in body) {
      crewId = body.id;
      kind = crewServices[body.id];
    } else {
      crewId = undefined;
      kind = body.kind;
    }
  }
  const station = kind ? stations.find((s) => s.kind === kind) : undefined;
  if (!station || !target || !kind) return null;
  const matchKind = kind;
  const resolve = (): Point | null => {
    if (crewId) {
      return (
        ctx.hubCrew?.find((p) => p.id === crewId) ??
        ctx.hubOperators?.find((o) => o.kind === matchKind) ??
        null
      );
    }
    return (
      ctx.hubOperators?.find((o) => o.kind === matchKind) ??
      ctx.hubCrew?.find((p) => crewServices[p.id] === matchKind) ??
      null
    );
  };
  return { ...station, x: target.x, z: target.z, talk: true, resolve };
}
