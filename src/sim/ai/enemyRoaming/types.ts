/** Shared shapes of the roaming behaviours. */

export interface Vec2XZ {
  readonly x: number;
  readonly z: number;
}

/** For the functions that write a state they were given. */
export type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export type PatrolMode = 'ping_pong' | 'loop';
