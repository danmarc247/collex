import type { SceneId } from '../../sim/world/actions';

/** What the story knows about the game in one frame. */
export interface StoryContext {
  scene: SceneId;
  depth: number;
  tick: number;
  compliance: number;
  friction: number;
  deaths: number;
  sectorsCleared: number;
  kills: number;
  /** Id of the zone the player is in (`wet_room_finale` for the last map), '' or absent elsewhere. */
  zone?: string;
  /** A zone of Sectors III to V, which runs in the foundry scene without being the Foundry. */
  gallery?: boolean;
}
