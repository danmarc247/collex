/** Map marker of the locked store, rigged offer or side room: a ring or a star, and a grey cross once it is used. */
import type { ObservedPoint } from '../../../sim/observations';
import { type MapMarker, registerMapMarkerProvider } from './registry';

const COLOR = {
  store: '#ffb347',
  offer: '#ff6bd6',
  breach: '#18e0d0',
  defence: '#18e0d0',
  salvage: '#18e0d0',
} as const;
const SHAPE = { store: 'ring', offer: 'star', breach: 'ring', defence: 'ring', salvage: 'ring' } as const;
const USED = { color: '#8a929b', shape: 'cross' } as const;
const LABEL = {
  store: 'LOCKED STORE',
  offer: 'RIGGED OFFER',
  breach: 'SIDE ROOM // BREACH',
  defence: 'SIDE ROOM // DEFENCE',
  salvage: 'SIDE ROOM // SALVAGE',
} as const;

export function pointMarkers(point: ObservedPoint | null | undefined): MapMarker[] {
  if (!point?.seen) return [];
  const look = point.used ? USED : { color: COLOR[point.kind], shape: SHAPE[point.kind] };
  return [
    {
      id: 'point',
      x: point.x,
      z: point.z,
      category: 'point',
      label: LABEL[point.kind],
      visibility: 'always',
      ...look,
    },
  ];
}

/** Listed in the map's legend only on a floor whose point the player has noticed. */
export function createPointMarkerSource() {
  let current: ObservedPoint | null = null;
  let remove: (() => void) | null = null;
  let listed: ObservedPoint['kind'] | null = null;
  const unlist = () => {
    remove?.();
    remove = null;
    listed = null;
  };
  return {
    update(point: ObservedPoint | null | undefined): void {
      current = point ?? null;
      const kind = current?.seen ? current.kind : null;
      if (kind === listed) return;
      unlist();
      if (!kind) return;
      listed = kind;
      remove = registerMapMarkerProvider({
        id: 'point-of-interest',
        label: LABEL[kind],
        category: 'point',
        color: COLOR[kind],
        shape: SHAPE[kind],
        getMarkers: () => pointMarkers(current),
      });
    },
    dispose: unlist,
  };
}
