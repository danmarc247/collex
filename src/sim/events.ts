import type { SimEvent as SharedSimEvent, SimEventType } from '../shared/protocol';
import type { PaintId } from '../shared/worldVocab';
import { Paint } from '../shared/worldVocab';
import type { Item } from './items/types';

export type { PaintId, SimEventType };
export { Paint };

/**
 * One-shot facts emitted by step() for rendering, audio and HUD feedback.
 * Cosmetic consumers only: nothing reads events back into the simulation.
 * Entity ids are koota entity numbers.
 */
export type SimEvent = SharedSimEvent<Item>;
