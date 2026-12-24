/** Counters for tests and the debug overlay. */
export interface ActorsDebug {
  actors: number;
  enemies: number;
  corpses: number;
  /** Staged figures. */
  cast: number;
  drones: number;
  drops: number;
  beams: number;
  telegraphs: number;
  trails: number;
  particles: number;
  projectiles: number;
  rigsCreated: number;
  afterimages: number;
  provingDummies: number;
  activeDeaths: number;
  /** Clip in front for the player, '' when none. */
  playerClip: string;
  playerWeapon: string;
  /** Source sub-meshes per character and merged triangles, from load. */
  merged: Record<string, { sourceMeshes: number; triangles: number }>;
}
