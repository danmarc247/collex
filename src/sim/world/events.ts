import type { SimEvent as SharedSimEvent, SimEventType } from '../../shared/protocol';
import type { PaintId } from '../../shared/worldVocab';
import { Paint } from '../../shared/worldVocab';
import type { Item } from '../items';

export type { PaintId, SimEventType };
export { Paint };

/**
 * One-shot facts emitted by step() for rendering, audio and HUD feedback.
 * Outside step() they are cosmetic: nothing feeds them back. Inside, later systems of the same step may
 * react to them (dodge passives, relic effects).
 * Entity ids are koota entity numbers.
 */
export type SimEvent = SharedSimEvent<Item>;
