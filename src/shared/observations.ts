/** A full entity id includes its lifetime, so recycling a slot cannot move an old visual. */
export interface ObservedPosition {
  readonly x: number;
  readonly z: number;
}
export interface ObservedEntity {
  readonly id: number;
  readonly position: ObservedPosition;
}
export interface ObservedMotion extends ObservedEntity {
  readonly previous: ObservedPosition;
  readonly facing: { readonly angle: number; readonly prev: number } | null;
  readonly velocity: ObservedPosition | null;
}
export interface ObservationHeader {
  readonly tick: number;
  readonly seed: number;
  readonly removed: readonly number[];
  readonly zoneId: string | null;
  readonly tilesetId: string | null;
}
