/** Plain data of the replay contracts. A leaf module: everything in the simulation may import it. */

/** The five contracts, in the order the board lists them. */
export const CONTRACT_IDS = ['overpopulation', 'blackout', 'hierarchy', 'recursion', 'corruption'] as const;
export type ContractId = (typeof CONTRACT_IDS)[number];

/** What a contract pays more of. The count of rewards never changes, only what they are. */
export type ContractReward = 'materials' | 'gems' | 'affixes' | 'signatures' | 'artifacts';

export const CONTRACT_REWARD: Readonly<Record<ContractId, ContractReward>> = {
  overpopulation: 'materials',
  blackout: 'gems',
  hierarchy: 'affixes',
  recursion: 'signatures',
  corruption: 'artifacts',
};

/** One choice of the board: a single contract, or two compatible ones once both were cleared alone. */
export interface ContractOffer {
  /** The contract ids in list order, joined by '+'. Send it back in the deploy command. */
  readonly id: string;
  readonly contracts: readonly ContractId[];
}

/** The replay being played, as the loaded floor sees it. */
export interface ActiveReplay {
  readonly zoneId: string;
  readonly floor: number;
  readonly totalFloors: number;
  /** Empty for an ordinary replay. */
  readonly contracts: readonly ContractId[];
}

/** Handed to every `onReplayFinished` listener, once per finished replay. */
export interface ReplayFinish {
  readonly zoneId: string;
  readonly contracts: readonly ContractId[];
  /** Finished replays of the character, this one included. */
  readonly finished: number;
}

export const isContractId = (id: string): id is ContractId =>
  (CONTRACT_IDS as readonly string[]).includes(id);

export function offerOf(contracts: readonly ContractId[]): ContractOffer {
  const sorted = CONTRACT_IDS.filter((id) => contracts.includes(id));
  return { id: sorted.join('+'), contracts: sorted };
}
