/** Words of the locked store, the rigged offer and the side room of a replay. */
export const pointText = {
  offerTitle: 'Rigged offer',
  take: 'F  Take the item and trigger the trap',
  defend: 'F  Start the pump, then hold the ring. It wakes the neighbours. Optional.',
  salvage: 'F  Cut the locker open and stay beside it. It is loud. Optional.',
} as const;

export const offerPrice = (point: { readonly friction: number; readonly ambush: number }): string =>
  `Taking it adds ${point.friction} Friction and wakes an elite pack of ${point.ambush} close by. Leaving it costs nothing.`;

export const storeLocked = (guards: number): string =>
  `Locked. ${guards} marked ${guards === 1 ? 'guard' : 'guards'} left.`;

export const sideRoomHeld = (kind: 'defence' | 'salvage', progress: number): string =>
  `${kind === 'defence' ? 'Hold the ring' : 'Stay beside the locker'}: ${Math.round(progress * 100)} %`;
