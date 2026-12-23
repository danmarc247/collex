/** The people of Outpost I: their names and which figure draws which `Npc` of the simulation. */
export const HUB_TRIAD_IDS = ['pell', 'solis', 'kroll'] as const;
export type HubTriadId = (typeof HUB_TRIAD_IDS)[number];

export const AMBIENT_CREW_IDS = ['sump_sweeper', 'offshift_runner', 'crate_courier'] as const;
export type AmbientCrewId = (typeof AMBIENT_CREW_IDS)[number];

export const HUB_CREW_IDS = [...HUB_TRIAD_IDS, ...AMBIENT_CREW_IDS] as const;
export type HubCrewId = (typeof HUB_CREW_IDS)[number];

export type HubNpcCategory = 'triad' | 'ambient';

export const NPC_METADATA: Readonly<
  Record<HubCrewId, { readonly category: HubNpcCategory; readonly displayName: string }>
> = {
  pell: { category: 'triad', displayName: 'Pell Hargreave' },
  solis: { category: 'triad', displayName: 'Dr. Maren Solis' },
  kroll: { category: 'triad', displayName: 'Vesper Kroll' },
  sump_sweeper: { category: 'ambient', displayName: 'Sump-Deck Sweeper' },
  offshift_runner: { category: 'ambient', displayName: 'Off-Shift Runner' },
  crate_courier: { category: 'ambient', displayName: 'Crate Courier' },
};

/** Every `Npc` id an outpost can hold (`hubNpcs.ts`, `createCrew`), with its figure. */
export const HUB_CREW_CAST: readonly { readonly npcId: string; readonly look: HubCrewId }[] = [
  { npcId: 'quartermaster', look: 'pell' },
  { npcId: 'optics_tech', look: 'solis' },
  { npcId: 'telemetry_archivist', look: 'kroll' },
  { npcId: 'sweeper_0', look: 'sump_sweeper' },
  { npcId: 'courier_1', look: 'crate_courier' },
  { npcId: 'smoker_2', look: 'offshift_runner' },
  { npcId: 'sweeper_3', look: 'sump_sweeper' },
];
