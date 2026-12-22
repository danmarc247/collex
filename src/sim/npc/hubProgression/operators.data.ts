/** The operators of the outpost: ids, names, stations. */
import type { HubNpcRole } from '../hubNpcs';

export const HUB_OPERATOR_IDS = ['pell', 'solis', 'kroll'] as const;

export type HubOperatorId = (typeof HUB_OPERATOR_IDS)[number];

export interface HubOperatorDescriptor {
  readonly id: HubOperatorId;
  readonly npcRole: HubNpcRole;
  readonly callsign: string;
  readonly displayName: string;
  readonly roleLabel: string;
  readonly bayLabel: string;
}

export const HUB_OPERATOR_DIRECTORY: Readonly<Record<HubOperatorId, HubOperatorDescriptor>> = Object.freeze({
  pell: Object.freeze({
    id: 'pell',
    npcRole: 'quartermaster',
    callsign: 'QM-04',
    displayName: 'PELL HARGREAVE',
    roleLabel: 'QUARTERMASTER',
    bayLabel: 'REQUISITION LOCKERS',
  }),
  solis: Object.freeze({
    id: 'solis',
    npcRole: 'optics_tech',
    callsign: 'OPT-04',
    displayName: 'DR. MAREN SOLIS',
    roleLabel: 'OPTICS & CALIBRATION',
    bayLabel: 'OPTICS BENCH',
  }),
  kroll: Object.freeze({
    id: 'kroll',
    npcRole: 'telemetry_archivist',
    callsign: 'ARC-04',
    displayName: 'VESPER KROLL',
    roleLabel: 'TELEMETRY ARCHIVIST',
    bayLabel: 'ARCHIVE CONSOLE',
  }),
});
