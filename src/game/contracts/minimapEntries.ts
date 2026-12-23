/** Read-only entries of the minimap feed. */

export interface MinimapRoomEntry {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly kind: string;
  readonly anchor: boolean;
}

export interface MinimapThreatEntry {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly kind: 'elite' | 'boss';
}

export interface MinimapPackEntry {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly n: number;
}
