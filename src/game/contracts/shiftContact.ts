import type { StationKind } from '../../sim/level';
import type { HubCrewId } from '../../sim/npc/crewCast';
import type { ShiftIntroStateId } from '../../sim/world/shiftIntro';

export interface HubOperatorAnchor {
  kind: StationKind;
  x: number;
  z: number;
}

export interface HubCrewAnchor {
  id: HubCrewId;
  x: number;
  z: number;
}

/** The service each walking member of the crew offers. */
export const crewServices: Partial<Record<HubCrewId, StationKind>> = {
  pell: 'merchant',
  solis: 'gaffer',
  kroll: 'supervisor',
};

const CONTACTS: Partial<Record<ShiftIntroStateId, StationKind>> = {
  kroll_briefing: 'supervisor',
  gear_draw: 'merchant',
  gate_deploy: 'gate',
};

/** Whom a new character should see next in an outpost, or null when nobody is waiting. */
export function shiftContact(beat: ShiftIntroStateId | undefined): StationKind | null {
  return beat ? (CONTACTS[beat] ?? null) : null;
}

interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Where that contact stands: the walking person, then the operator at the desk, then the station itself. */
export function contactSpot(
  kind: StationKind | null,
  crew: readonly (Spot & { readonly id: HubCrewId })[] | undefined,
  operators: readonly (Spot & { readonly kind: StationKind })[] | undefined,
  stations: readonly (Spot & { readonly kind: StationKind })[],
): Spot | null {
  if (!kind) return null;
  return (
    crew?.find((person) => crewServices[person.id] === kind) ??
    operators?.find((person) => person.kind === kind) ??
    stations.find((station) => station.kind === kind) ??
    null
  );
}
