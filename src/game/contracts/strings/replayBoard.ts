/** Words of the replay board at the gates and of the contract shown during play. */
import type { ContractId, ContractOffer } from '../../../sim/systems';

const names: Readonly<Record<ContractId, string>> = {
  overpopulation: 'OVERPOPULATION',
  blackout: 'BLACKOUT',
  hierarchy: 'HIERARCHY',
  recursion: 'RECURSION',
  corruption: 'CORRUPTION',
};

const threats: Readonly<Record<ContractId, string>> = {
  overpopulation: 'The same crowd, standing closer together.',
  blackout: 'Power fails in marked circles. Leave before it returns.',
  hierarchy: 'More of the ordinary staff has been promoted to elite.',
  recursion: 'The boss borrows patterns from its next phase.',
  corruption: 'Elites carry a second modifier.',
};

const rewards: Readonly<Record<ContractId, string>> = {
  overpopulation: 'More crafting materials',
  blackout: 'Lenses and Cues can drop',
  hierarchy: 'More rare affixes',
  recursion: 'Better odds of a signature relic',
  corruption: 'More Artifacts',
};

const all = (offer: Pick<ContractOffer, 'contracts'>, words: Readonly<Record<ContractId, string>>) =>
  offer.contracts.map((id) => words[id]);

export const replayBoard = {
  title: 'REPLAY BOARD',
  replay: (zone: string, floors: number) => `REPLAY // ${zone} (${floors} FLOORS)`,
  goOn: (zone: string, floor: number) => `GO ON // ${zone} (FLOOR ${floor})`,
  ordinary: 'Ordinary replay. Nothing extra to read.',
  contract: (offer: Pick<ContractOffer, 'contracts'>) => all(offer, names).join(' + '),
  threat: (offer: Pick<ContractOffer, 'contracts'>) => all(offer, threats).join(' '),
  reward: (offer: Pick<ContractOffer, 'contracts'>) => `Pays: ${all(offer, rewards).join('. ')}.`,
  underWay: (offer: Pick<ContractOffer, 'contracts'> | null) =>
    offer
      ? `Under way: ${all(offer, names).join(' + ')}. Finish this run for new contracts.`
      : 'Under way without a contract. Finish this run to sign one.',
  terms: 'Contracts are optional. They change what drops, never how much. Same XP.',
  stamped: (clears: number) => `Cleared ${clears}×`,
  pick: 'ANY CLEARED ZONE',
  pickLabel: (zone: string) => `Show ${zone} on the board`,
  record: (stamps: number, total: number, pairs: number) =>
    stamps === 0
      ? 'Clear two contracts to unlock them as a pair.'
      : stamps === total
        ? `Contract stamps: ${total} of ${total}. The ledger is full. Nobody will check it.`
        : `Contract stamps: ${stamps} of ${total}. Pairs unlocked: ${pairs}.`,
  active: 'CONTRACT',
} as const;
