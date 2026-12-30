/** Breaks up the whole picture when the player takes a critical hit, in the way of what did the damage. */
import type { PostControls } from '../../engine/look';
import { BREAK_KINDS, createPictureBreak } from '../../engine/pictureBreak';
import type { SimEvent } from '../../sim/world/events';
import type { Settings } from '../contracts/hudState';
import { ZONE_PALETTES } from '../view/level/harmony/zonePalettes';
import type { TilesetId } from '../view/level/tilesets';

const STRENGTH = { full: 1, half: 0.5, off: 0 } as const;
/** Seconds between two in the review that shows all seven in turn. */
const DEMO_EVERY = 2;

export type ScreenBreakSettings = Pick<Settings, 'screenBreak' | 'reduceFlashing' | 'reducedMotion'>;

export function createScreenBreak(
  controls: Pick<PostControls, 'pictureBreak' | 'tornColor'>,
  demo = false,
): (
  events: readonly SimEvent[],
  time: number,
  tileset: string | undefined,
  settings: ScreenBreakSettings,
) => void {
  const picture = createPictureBreak();
  let shown = -1;
  controls.pictureBreak = picture.frame;
  return (events, time, tileset, settings) => {
    const strength = STRENGTH[settings.screenBreak];
    if (strength > 0)
      for (const e of events)
        if (e.type === 'hit' && e.player && e.heavy && picture.start(e.heavy, time)) {
          const palette = ZONE_PALETTES[tileset as TilesetId];
          if (palette) controls.tornColor = palette.light;
        }
    const turn = Math.floor(time / DEMO_EVERY);
    if (demo && turn !== shown) {
      shown = turn;
      const kind = BREAK_KINDS[turn % BREAK_KINDS.length];
      if (kind) picture.start(kind, time);
    }
    picture.update(time, strength, settings.reduceFlashing || settings.reducedMotion);
  };
}
