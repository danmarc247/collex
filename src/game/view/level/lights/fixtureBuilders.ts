/** Lamps are lit per instance. The two anchor spaces match the simulation light sockets. */
import type { LevelLight } from '../../../../sim/level';
import { FX } from '../kit/partKit';
import { castKit } from '../props/propBuilders';

type LightKind = LevelLight['kind'];

export const FIXTURES = {
  tube: { anchor: 'light', poleTop: null },
  sign: { anchor: 'ground', poleTop: null },
  flood: { anchor: 'light', poleTop: -0.1 },
  crt: { anchor: 'ground', poleTop: null },
  sodium: { anchor: 'light', poleTop: 0.05 },
  barrel_fire: { anchor: 'ground', poleTop: null },
  emergency: { anchor: 'light', poleTop: null },
} as const satisfies Record<LightKind, { anchor: 'light' | 'ground'; poleTop: number | null }>;

export function buildFixtureGeometry(kind: LightKind) {
  return castKit(`fixture_${kind}`, FX.LAMP);
}
