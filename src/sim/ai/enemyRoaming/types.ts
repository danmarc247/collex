/** Shared shapes of the roaming behaviours. */

export interface Vec2XZ {
  readonly x: number;
  readonly z: number;
}

export type PatrolMode = 'ping_pong' | 'loop';
