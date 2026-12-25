import type { HubShortcutBinding } from '../contracts/hubShortcuts';

/** Keys that open a service of the outpost from anywhere in it. */
export const HUB_SHORTCUTS: readonly HubShortcutBinding[] = [
  { id: 'hub-merchant', label: 'Pell Hargreave / Vendor', code: 'KeyV', target: 'merchant' },
  { id: 'hub-gaffer', label: 'Dr. Maren Solis / Calibration', code: 'KeyG', target: 'gaffer' },
  { id: 'hub-supervisor', label: 'Vesper Kroll / Bounties', code: 'KeyB', target: 'supervisor' },
  { id: 'hub-stash', label: 'Stash Locker', code: 'KeyT', target: 'stash' },
  { id: 'hub-telemetry', label: 'Telemetry Wall', code: 'KeyL', target: 'telemetry' },
  { id: 'hub-proving-bay', label: 'Proving Bay Mode Cycle', code: 'KeyP', target: 'proving_bay' },
];
