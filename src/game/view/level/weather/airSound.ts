/**
 * A sound of the air of a Zone or of a piece that lands, at the place where it is seen. On its own, so the view
 * types need no shader code.
 */
export interface AirSound {
  readonly name:
    | 'fault_fire'
    | 'fault_sump'
    | 'fault_arc'
    | 'fault_sparks'
    | 'fault_steam'
    | `land_${'sheet' | 'block' | 'heavy' | 'glass'}`;
  readonly x: number;
  readonly z: number;
}
