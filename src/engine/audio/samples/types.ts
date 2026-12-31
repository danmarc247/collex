/** `core` loads after the first click; the others only while the player is in that Sector. */
export type SampleScope = 'core' | `sector-${1 | 2 | 3 | 4 | 5}`;

/** Folder under `public/assets/sounds/` and row in the table of limits. */
export type SampleGroup =
  | 'swing'
  | 'shot'
  | 'hit'
  | 'guard'
  | 'blast'
  | 'warning'
  | 'enemy'
  | 'machine'
  | 'weather'
  | 'room'
  | 'loot'
  | 'entrance';

export interface SampleDef {
  scope: SampleScope;
  group: SampleGroup;
  /** Loads only in this place of its Sector (tileset id). */
  place?: string;
  /** Files `<name>_1.ogg` to `<name>_<variants>.ogg`. */
  variants: number;
  /** On top of the `gain` of the generated sound, so that both are equally loud in the game. */
  gain: number;
  /** Share of the playback speed that changes by chance. Default 0.03. */
  pitchVar?: number;
  /** Two channels with a room of their own: played as recorded, without the answer of the place. */
  stereo?: boolean;
  /** Failed the mix check. Keep it in the comparison without replacing the live cue. */
  reviewOnly?: boolean;
}
