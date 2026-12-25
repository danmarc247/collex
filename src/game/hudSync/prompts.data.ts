import type { StationKind } from '../../sim/level';
import { operatorNames } from '../contracts/operatorNames';
import { stationName } from '../contracts/strings';

export interface StationPrompt {
  station: StationKind;
  text: string;
  shortcut?: string;
}

/** Interact prompts. Station names come from the panel titles via `stationName`, so they cannot drift. */
export const PROMPTS: Record<StationKind, StationPrompt> = {
  merchant: { station: 'merchant', text: `F  Talk to ${operatorNames.merchant}` },
  gaffer: { station: 'gaffer', text: `F  Talk to ${operatorNames.gaffer}` },
  supervisor: { station: 'supervisor', text: `F  Talk to ${operatorNames.supervisor}` },
  vending: { station: 'vending', text: `F  Use ${stationName('vending')}` },
  proptable: { station: 'proptable', text: `F  Use ${stationName('proptable')}` },
  dubbing: { station: 'dubbing', text: `F  Enter ${stationName('dubbing')}` },
  gate: { station: 'gate', text: 'F  Open the gate schedule' },
  exit: { station: 'exit', text: 'F  Leave the sector' },
};

export const PROMPTS_OUTPOST2: Record<StationKind, StationPrompt> = {
  merchant: { station: 'merchant', text: `F  Talk to ${stationName('merchant', 1)}` },
  gaffer: { station: 'gaffer', text: `F  Talk to ${stationName('gaffer', 1)}` },
  supervisor: { station: 'supervisor', text: `F  Approach ${stationName('supervisor', 1)}` },
  vending: { station: 'vending', text: `F  Use ${stationName('vending', 1)}` },
  proptable: { station: 'proptable', text: `F  Use ${stationName('proptable', 1)}` },
  dubbing: { station: 'dubbing', text: `F  Enter ${stationName('dubbing', 1)}` },
  gate: { station: 'gate', text: `F  Talk to ${stationName('gate', 1)}` },
  exit: { station: 'exit', text: 'F  Leave the sector' },
};

/** The wall belongs to Kroll's wing. L is its key in every outpost (`hubShortcuts.data.ts`). */
export const TELEMETRY_WALL_PROMPT: StationPrompt = {
  station: 'supervisor',
  text: 'F  Read the telemetry wall',
  shortcut: 'KeyL',
};

/** The pad in front of Dr. Solis' bay opens the character sheet with the rig. */
export const INSPECTION_PAD_PROMPT: StationPrompt = { station: 'gaffer', text: 'F  Inspect the rig' };

export const EXIT_LOCKED_PROMPT: StationPrompt = {
  station: 'exit',
  text: 'Exit sealed. The sector is not finished.',
};
