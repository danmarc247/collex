/**
 * Stations built from kit pieces, each a clear silhouette with its own light colour so it reads from the
 * top-down camera: the gate (big shutter with hazard stripes and an amber beacon) and the exit (freight lift
 * platform with a pulsing ring, amber closed, green-cyan open). The other stations are models (stationModels.ts).
 */
import type { StationKind } from '../../../../sim/level';
import { DETAIL, FX, type PartKit } from '../kit/partKit';
import { C } from '../props/propBuilders';

const metal = { roughness: 0.5, metalness: 0.7 };

function gate(k: PartKit): void {
  const w = 4.2;
  for (const x of [-w / 2, w / 2])
    k.box(0.35, 3.3, 0.5, x, 0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  k.box(w + 0.35, 0.5, 0.55, 0, 3.0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  // Corrugated shutter.
  for (let i = 0; i < 14; i++)
    k.box(w - 0.3, 0.16, 0.06, 0, 0.1 + i * 0.21, (i % 2) * 0.03, 0x5a5e62, {
      ...metal,
      detail: DETAIL.RUST,
    });
  // Hazard stripes along the bottom rail.
  for (let i = 0; i < 12; i++)
    k.box(0.32, 0.12, 0.02, -w / 2 + 0.35 + i * 0.32, 0.25, 0.08, i % 2 ? C.hazardYellow : C.rubber, {
      roughness: 0.6,
      rot: [0, 0, 0.5],
    });
  k.cyl(0.14, 0.16, 0.28, 0, 3.5, 0.1, C.amber, { emissive: 4, fx: FX.BEACON, roughness: 0.2 }, 12);
  k.cyl(0.18, 0.18, 0.05, 0, 3.48, 0.1, C.darkSteel, metal, 12);
}

function exit(k: PartKit): void {
  k.box(3.0, 0.12, 3.0, 0, 0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  for (let i = 0; i < 9; i++) k.box(2.8, 0.02, 0.06, 0, 0.12, -1.2 + i * 0.3, 0x1a1c1f, metal);
  for (const x of [-1.45, 1.45])
    for (const z of [-1.45, 1.45]) k.box(0.14, 3.2, 0.14, x, 0, z, C.hazardYellow, { roughness: 0.5 });
  k.box(3.1, 0.12, 0.14, 0, 3.2, -1.45, C.darkSteel, metal);
  k.box(3.1, 0.12, 0.14, 0, 3.2, 1.45, C.darkSteel, metal);
  k.ring(1.15, 0.05, 0, 0.16, 0, C.amber, { emissive: 4.5, fx: FX.EXIT_RING }, 32);
  k.ring(0.7, 0.025, 0, 0.16, 0, C.amber, { emissive: 3, fx: FX.EXIT_RING }, 24);
  // Chevrons pointing in.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    k.box(0.35, 0.02, 0.08, Math.sin(a) * 1.35, 0.13, Math.cos(a) * 1.35, C.hazardYellow, {
      emissive: 0.4,
      rot: [0, a, 0],
    });
  }
}

/** Stands where a model did not load, so that the station can still be found. */
export function standIn(k: PartKit): void {
  k.box(1.7, 1.1, 0.8, 0, 0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  k.box(1.5, 0.06, 0.05, 0, 0.9, 0.41, C.amber, { emissive: 2 });
}

export const STATION_BUILDERS: Partial<Record<StationKind, (k: PartKit) => void>> = { gate, exit };
