/** Words of the locked store and the rigged offer. */
export const pointText = {
  offerTitle: 'Rigged offer',
  take: 'F  Take the item and trigger the trap',
} as const;

export const offerPrice = (point: { readonly friction: number; readonly ambush: number }): string =>
  `Taking it adds ${point.friction} Friction and wakes an elite pack of ${point.ambush} close by. Leaving it costs nothing.`;

export const storeLocked = (guards: number): string =>
  `Locked. ${guards} marked ${guards === 1 ? 'guard' : 'guards'} left.`;
