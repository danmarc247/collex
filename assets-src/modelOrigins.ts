/**
 * Where every model comes from and whether it still has to be replaced (change asset-renewal).
 * One line per model: name, origin, state, and the reason when it is kept.
 */
import { arsenalOrigins } from './modelOriginsArsenal.data';
import { fileOrigins } from './modelOriginsFiles.data';
import { kitOrigins } from './modelOriginsKit.data';

export type OriginState = 'rebuilt' | 'old' | 'kept';
export type ModelOrigin =
  | readonly [name: string, origin: string, state: 'rebuilt' | 'old']
  | readonly [name: string, origin: string, state: 'kept', reason: string];

export { arsenalOrigins, fileOrigins, kitOrigins };
