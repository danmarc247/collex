/**
 * Deterministic Hard Sci-Fi Lore & Telemetry Generator powered by `tracery-grammar`
 * (`galaxykate/tracery`, Apache-2.0) + `pure-rand` seeded RNG.
 *
 * Pure headless `src/sim/` module (zero Three.js, zero DOM, 100% reproducible per seed).
 * Generates Sector Zero terminal dossiers, item provenance notes, and sector dispatches
 * strictly in Collex's clinical hard sci-fi voice.
 */
import tracery from 'tracery-grammar';
import { createRng } from '../core';

const SECTOR_LORE_GRAMMAR: Record<string, string[]> = {
  sectorOrigin: [
    '[#prefix#] #facility# — #condition#. #directive#',
    'LOG #code#: #facility# reports #anomaly# across #subzone#. #directive#',
  ],
  itemOrigin: [
    'Recovered from #subzone# (#code#). #provenance#',
    'Serial #code# // #manufacturer# issue. #provenance#',
  ],
  prefix: ['TELEMETRY', 'DISPATCH', 'ARCHIVE', 'SIGNAL', 'GRID-04'],
  code: ['SX-09', 'K4-812', 'V7-304', 'N0-118', 'R2-640', 'C9-047'],
  facility: [
    'Sub-Deck Relay 09',
    'Conduit Manifold IV',
    'Foundry Sump 14',
    'Optic Vault C',
    'Drainage Spine 02',
    'Cryo-Bulkhead 11',
  ],
  subzone: [
    'Lower Hex Basin',
    'Sodium Corridor 07',
    'Ferrofluid Trench',
    'Alabaster Annex',
    'Astrolabe Shaft',
    'Sub-Deck Transit Ring',
  ],
  condition: [
    'barometric seal degraded to 41%',
    'sodium floodlights cycling on 14s fault interval',
    'autonomous patrol density elevated 2.4x above baseline',
    'standing condensate conducting 180V residual charge',
    'cipher lock engaged on outbound transit gate',
  ],
  anomaly: [
    'unregistered synthetic pack convergence',
    'periodic thermal spikes along the hexagonal floor seams',
    'encrypted beacon ping repeating every 60 ticks',
    'corrosive slurry seepage from upper pressure valves',
  ],
  directive: [
    'Unit K-04 cleared for containment sweep.',
    'Salvage intact hardware; purge hostile chassis.',
    'Maintain sync rating and report exit telemetry.',
    'Do not break perimeter lock before sector clearance.',
  ],
  manufacturer: [
    'Kestrel Heavy Optics',
    'Vektor-09 Foundry Works',
    'Sable Industrial Systems',
    'Meridian Cryo-Forge',
    'Orlon Tactical Hardware',
  ],
  provenance: [
    'Casing scarred by high-voltage arc discharge; internals calibrated to spec.',
    'Bears stamped asset plate from a decommissioned containment unit.',
    'Thermal baffling replaced with field-machined alloy shims.',
    'Optic bus still holds residual targeting telemetry from Sector Zero.',
    'Sealed in oilcloth; zero corrosion on the primary rail.',
  ],
};

function runGrammar(seed: number, rule: string): string {
  const rng = createRng(seed);
  tracery.setRng(() => rng.next());
  const grammar = tracery.createGrammar(SECTOR_LORE_GRAMMAR);
  grammar.addModifiers(tracery.baseEngModifiers);
  return grammar.flatten(rule);
}

/** Deterministic Sector Zero telemetry dispatch for a given seed and sector depth. */
export function generateSectorLore(seed: number, depth = 0): string {
  return runGrammar(((seed * 2654435761) ^ (depth * 40503)) >>> 0, '#sectorOrigin#');
}

/** Deterministic hard sci-fi provenance line for an item id and seed. */
export function generateItemLore(seed: number, itemId: number): string {
  return runGrammar(((seed * 2246822519) ^ (itemId * 3266489917)) >>> 0, '#itemOrigin#');
}
