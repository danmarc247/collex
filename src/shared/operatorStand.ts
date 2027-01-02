/** Local standing position of each staffed outpost operator, shared by view placement and sim proximity. */
export const OPERATOR_STAND_OFFSET = {
  merchant: { x: -1.32, z: 0.35 },
  gaffer: { x: -1.48, z: 0.35 },
  supervisor: { x: -1.48, z: 0.35 },
} as const;

export type StaffedStationKind = keyof typeof OPERATOR_STAND_OFFSET;

/**
 * World-space standing point for a staffed station's operator, matching Three.js
 * `Matrix4.makeRotationY((station.rot * Math.PI) / 2)` followed by translation to `(station.x, 0, station.z)`.
 */
export function operatorStandWorld(station: {
  readonly kind: string;
  readonly x: number;
  readonly z: number;
  readonly rot: number;
}): { x: number; z: number } | null {
  if (!Object.hasOwn(OPERATOR_STAND_OFFSET, station.kind)) return null;
  const offset = OPERATOR_STAND_OFFSET[station.kind as StaffedStationKind];
  const angle = (station.rot * Math.PI) / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: station.x + cos * offset.x + sin * offset.z,
    z: station.z - sin * offset.x + cos * offset.z,
  };
}
