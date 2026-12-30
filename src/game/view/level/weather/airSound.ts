/** A sound of the air of a Zone, at the place where it is seen. On its own, so the view types need no shader code. */
export interface AirSound {
  readonly name: 'fault_arc' | 'fault_sparks' | 'fault_steam';
  readonly x: number;
  readonly z: number;
}
