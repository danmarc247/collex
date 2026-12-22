/** What the bot sees in one step. The modes read it and write `actions` and `botState`. */

import type { SceneId, StationKind } from '../../../shared/worldVocab';
import type { Actions } from '../../actions';
import type { Sim } from '../../sim';
import type { FloorHazardZone } from './hazards';
import type { DropCandidate, EnemyCandidate } from './search';
import type { AutoplayBotState } from './types';

export interface BotView {
  sim: Sim;
  botState: AutoplayBotState;
  /** The frame this step returns. */
  actions: Actions;
  run: { scene: SceneId; exitOpen: boolean; nearStation: StationKind | '' };
  px: number;
  pz: number;
  playerCell: number;
  nearestEnemy: EnemyCandidate | null;
  /** Null also when the bag is full. */
  nearestItemDrop: DropCandidate | null;
  isRanged: boolean;
  attackRange: number;
  canAttackNow: boolean;
  canDodge: boolean;
  floorHazards: FloorHazardZone[];
  hazardCells: Set<number> | null;
}
