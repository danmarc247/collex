/** The bounties the board draws from. */
import { TILESET_ECOLOGIES } from '../../enemies';
import type { BountyObjectiveKind } from './types';

export const SHIFT_BOUNTY_COUNT = 3;

interface BountyTemplate {
  readonly kind: BountyObjectiveKind;
  readonly titles: readonly string[];
  readonly describe: (target: number) => string;
  readonly targetRange: readonly [number, number];
  readonly baseScrip: number;
  readonly scripPerUnit: number;
  readonly highTierBias: boolean;
}

/** Titles that saved boards may still carry. */
export const RENAMED_BOUNTY_TITLES: Readonly<Record<string, string>> = {
  'Conduit Traversal // Wing Clear': 'Conduit Traversal // Floor Clear',
  'Sector 01 // Multi-Wing Breach': 'Sector 01 // Multi-Floor Breach',
};

/** The bosses of the three Sector I Zones, by the names they carry in the game. */
export const SECTOR1_ZONE_BOSS_NAMES: readonly string[] = [
  'corroded_noir',
  'subdeck_media',
  'cyanotype_vault',
].flatMap((id) => TILESET_ECOLOGIES[id]?.boss.name ?? []);

export const BOUNTY_TEMPLATES: readonly BountyTemplate[] = [
  {
    kind: 'kill_enemies',
    titles: ['Perimeter Sweep // Hostile Purge', 'Corroded Noir // Chassis Clearance'],
    describe: (target) => `Neutralize ${target} hostile units in the Zones of Sector 01.`,
    targetRange: [16, 28],
    baseScrip: 35,
    scripPerUnit: 2,
    highTierBias: false,
  },
  {
    kind: 'kill_rares',
    titles: ['Priority Threat // Affixed Targets', 'Elite Telemetry // Rare Neutralization'],
    describe: (target) => `Eliminate ${target} Rare affixed champions in Sector 01.`,
    targetRange: [2, 4],
    baseScrip: 55,
    scripPerUnit: 20,
    highTierBias: true,
  },
  {
    kind: 'clear_wings',
    titles: ['Conduit Traversal // Floor Clear', 'Sector 01 // Multi-Floor Breach'],
    describe: (target) => `Clear ${target} floors in the Zones of Sector 01.`,
    targetRange: [2, 4],
    baseScrip: 45,
    scripPerUnit: 18,
    highTierBias: false,
  },
  {
    kind: 'break_crates',
    titles: ['Supply Recovery // Crate Salvage', 'Junction Reclaim // Ordnance Crates'],
    describe: (target) => `Breach ${target} supply crates in Sector 01 corridors.`,
    targetRange: [6, 12],
    baseScrip: 30,
    scripPerUnit: 4,
    highTierBias: false,
  },
  {
    kind: 'defeat_boss',
    titles: ['Termination Order // Zone Boss', 'Capstone Order // Zone Boss'],
    describe: () => `Defeat a Zone boss of Sector 01: ${SECTOR1_ZONE_BOSS_NAMES.join(', ')}.`,
    targetRange: [1, 1],
    baseScrip: 110,
    scripPerUnit: 0,
    highTierBias: true,
  },
  {
    kind: 'extract_scrip',
    titles: ['Salvage Quota // Scrip Haul', 'Outpost Ledger // Scrip Recovery'],
    describe: (target) => `Recover ${target} Scrip from Sector 01 hostiles and containers.`,
    targetRange: [80, 140],
    baseScrip: 40,
    scripPerUnit: 0.4,
    highTierBias: false,
  },
] as const;
