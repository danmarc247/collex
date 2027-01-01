export const HUB_OPERATOR_IDS = ['merchant', 'gaffer', 'supervisor'] as const;

export type HubOperatorId = (typeof HUB_OPERATOR_IDS)[number];

export const ACT2_OPERATOR_IDS = [
  'merchant',
  'gaffer',
  'supervisor',
  'proptable',
  'dubbing',
  'gate',
] as const;

export type Act2OperatorId = (typeof ACT2_OPERATOR_IDS)[number];

export const OUTPOST2_NPC_IDS = [
  'hub2_pell',
  'hub2_marguerite',
  'hub2_philippa',
  'hub2_sunil',
  'hub2_odalys',
  'hub2_teddy',
  'hub2_ludo',
  'vending',
  'proptable',
  'dubbing',
  'gate',
  'supply_quartermaster',
  'furnace_calibrator',
  'armor_smith',
] as const;

export const HUB_STATION_ACTIVITIES = ['shop_merchant', 'bench_calibration', 'board_bounties'] as const;

export type HubStationActivity = (typeof HUB_STATION_ACTIVITIES)[number];

export type ExtendedHubStationActivity =
  | HubStationActivity
  | 'stash_locker'
  | 'proving_target_console'
  | 'warp_gate'
  | 'armor_repair'
  | 'shield_calibration'
  | 'foundry_forge'
  | 'station_service';

export const OPERATOR_TO_ACTIVITY: Readonly<Record<HubOperatorId, HubStationActivity>> = Object.freeze({
  merchant: 'shop_merchant',
  gaffer: 'bench_calibration',
  supervisor: 'board_bounties',
});

export const HUB_NPC_TO_ACTIVITY: Readonly<Record<string, ExtendedHubStationActivity>> = Object.freeze({
  merchant: 'shop_merchant',
  gaffer: 'bench_calibration',
  supervisor: 'board_bounties',
  quartermaster: 'shop_merchant',
  optics_tech: 'bench_calibration',
  telemetry_archivist: 'board_bounties',
  hub2_pell: 'shop_merchant',
  hub2_marguerite: 'bench_calibration',
  hub2_philippa: 'board_bounties',
  hub2_sunil: 'stash_locker',
  hub2_odalys: 'stash_locker',
  hub2_teddy: 'proving_target_console',
  hub2_ludo: 'warp_gate',
  vending: 'stash_locker',
  proptable: 'stash_locker',
  dubbing: 'proving_target_console',
  gate: 'warp_gate',
  supply_quartermaster: 'shop_merchant',
  furnace_calibrator: 'bench_calibration',
  armor_smith: 'armor_repair',
});

export const POST_STORY_BEAT_PRIORITY = 1000;

export interface OperatorDialogueBeat {
  readonly id: string;
  readonly operatorId: HubOperatorId;
  readonly inkKnot: string;
  readonly requiredClearedZones?: readonly string[];
  readonly minDeaths?: number;
  readonly priority: number;
  readonly isPostStory?: boolean;
}

export interface HubNpcDialogueBeat {
  readonly id: string;
  readonly npcId?: string;
  readonly operatorId: string;
  readonly inkKnot: string;
  readonly requiredClearedZones?: readonly string[];
  readonly minDeaths?: number;
  readonly priority: number;
  readonly isPostStory?: boolean;
}

export interface PostStoryDialogueBeat extends HubNpcDialogueBeat {
  readonly npcId: string;
  readonly isPostStory: true;
}

export interface HubDialogueProgress {
  readonly seenBeatIds: ReadonlySet<string> | readonly string[];
  readonly clearedZones: ReadonlySet<string> | readonly string[];
  readonly deaths: number;
  /** Reached story ending; empty or missing while the story still runs. */
  readonly ending?: string;
  readonly hubDepth?: number;
}

export interface PostFinaleNpcContext {
  readonly seenBeatIds: ReadonlySet<string> | readonly string[];
  /** Reached story ending; empty or missing while the story still runs. */
  readonly ending?: string;
  /** 0 is Outpost-04; later outposts have a cast of their own. */
  readonly hubDepth?: number;
}

export interface OperatorDialogueInteraction {
  readonly mode: 'dialogue';
  readonly operatorId: HubOperatorId;
  readonly beat: OperatorDialogueBeat;
  readonly fallbackActivity: HubStationActivity;
  readonly isPostStory?: true;
  readonly beatId?: string;
  readonly knot?: string;
}

export interface OperatorActivityInteraction {
  readonly mode: 'activity';
  readonly operatorId: HubOperatorId;
  readonly activity: HubStationActivity;
  readonly allowRevisitDialogue: boolean;
  readonly purelyFunctional?: boolean;
  readonly beatId?: null;
  readonly knot?: null;
}

export type OperatorInteractionResolution = OperatorDialogueInteraction | OperatorActivityInteraction;

export interface HubNpcDialogueInteraction {
  readonly mode: 'dialogue';
  readonly operatorId: string;
  readonly beat: HubNpcDialogueBeat;
  readonly fallbackActivity: ExtendedHubStationActivity;
  readonly isPostStory?: true;
  readonly beatId?: string;
  readonly knot?: string;
}

export interface HubNpcActivityInteraction {
  readonly mode: 'activity';
  readonly operatorId: string;
  readonly activity: ExtendedHubStationActivity;
  readonly allowRevisitDialogue: boolean;
  readonly purelyFunctional?: boolean;
  readonly beatId?: null;
  readonly knot?: null;
}

export type HubNpcInteractionResolution = HubNpcDialogueInteraction | HubNpcActivityInteraction;

export const ACT2_OPERATOR_TO_ACTIVITY: Readonly<Record<Act2OperatorId, ExtendedHubStationActivity>> =
  Object.freeze({
    merchant: 'shop_merchant',
    gaffer: 'shield_calibration',
    supervisor: 'board_bounties',
    proptable: 'foundry_forge',
    dubbing: 'proving_target_console',
    gate: 'warp_gate',
  });

/**
 * Ordered Sector I reactive dialogue beats for Outpost-04 operators:
 *  - `'merchant'` (Pell Hargreave)
 *  - `'gaffer'` (Dr. Maren Solis)
 *  - `'supervisor'` (Vesper Kroll)
 */
export const ACT1_OPERATOR_BEATS: readonly OperatorDialogueBeat[] = Object.freeze([
  // Merchant (Pell Hargreave)
  Object.freeze({
    id: 'merchant_arrival',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_arrival',
    priority: 10,
  }),
  Object.freeze({
    id: 'merchant_post_first_death',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_first_death',
    minDeaths: 1,
    priority: 20,
  }),
  Object.freeze({
    id: 'merchant_post_corroded_noir',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_corroded_clear',
    requiredClearedZones: Object.freeze(['corroded_noir']),
    priority: 30,
  }),
  Object.freeze({
    id: 'merchant_post_subdeck_media',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_subdeck_clear',
    requiredClearedZones: Object.freeze(['subdeck_media']),
    priority: 40,
  }),
  Object.freeze({
    id: 'merchant_post_cyanotype_vault',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_cyanotype_clear',
    requiredClearedZones: Object.freeze(['cyanotype_vault']),
    priority: 50,
  }),

  // Gaffer (Dr. Maren Solis)
  Object.freeze({
    id: 'gaffer_rig_calibration',
    operatorId: 'gaffer',
    inkKnot: 'hub_maren_arrival',
    priority: 10,
  }),
  Object.freeze({
    id: 'gaffer_post_corroded_noir',
    operatorId: 'gaffer',
    inkKnot: 'hub_maren_corroded_clear',
    requiredClearedZones: Object.freeze(['corroded_noir']),
    priority: 20,
  }),
  Object.freeze({
    id: 'gaffer_post_subdeck_media',
    operatorId: 'gaffer',
    inkKnot: 'hub_maren_subdeck_clear',
    requiredClearedZones: Object.freeze(['subdeck_media']),
    priority: 30,
  }),
  Object.freeze({
    id: 'gaffer_post_cyanotype_vault',
    operatorId: 'gaffer',
    inkKnot: 'hub_maren_cyanotype_clear',
    requiredClearedZones: Object.freeze(['cyanotype_vault']),
    priority: 40,
  }),

  // Supervisor (Vesper Kroll)
  Object.freeze({
    id: 'supervisor_sector01_briefing',
    operatorId: 'supervisor',
    inkKnot: 'ch01_kroll_briefing',
    priority: 10,
  }),
  Object.freeze({
    id: 'supervisor_post_corroded_noir',
    operatorId: 'supervisor',
    inkKnot: 'hub_kroll_corroded_clear',
    requiredClearedZones: Object.freeze(['corroded_noir']),
    priority: 20,
  }),
  Object.freeze({
    id: 'supervisor_post_subdeck_media',
    operatorId: 'supervisor',
    inkKnot: 'hub_kroll_subdeck_clear',
    requiredClearedZones: Object.freeze(['subdeck_media']),
    priority: 30,
  }),
  Object.freeze({
    id: 'supervisor_outpost2_authorization',
    operatorId: 'supervisor',
    inkKnot: 'hub_kroll_all_zones_clear',
    requiredClearedZones: Object.freeze(['corroded_noir', 'subdeck_media', 'cyanotype_vault']),
    priority: 50,
  }),
  Object.freeze({
    id: 'supervisor_outpost2_telemetry_seal',
    operatorId: 'supervisor',
    inkKnot: 'hub_outpost2_telemetry_seal',
    requiredClearedZones: Object.freeze(['corroded_noir', 'subdeck_media', 'cyanotype_vault']),
    priority: 45,
  }),
]);

/**
 * Ordered Sector II reactive dialogue beats for Outpost II (`hub_foundry`, `hubDepth === 1`) operators:
 *  - `'merchant'` (Pell Hargreave, QM-02)
 *  - `'gaffer'` (Marguerite Okonkwo-Bell, OPT-02)
 *  - `'supervisor'` (Philippa Marrow, ARC-02)
 *  - `'proptable'` (Odalys Frame, ARM-02)
 *  - `'dubbing'` (Teddy Vasquez-Moll, PRV-02)
 *  - `'gate'` (Ludo Fennimore, GATE-02)
 */
export const ACT2_OPERATOR_BEATS: readonly HubNpcDialogueBeat[] = Object.freeze([
  // Arrival triad (Sodium Sanctuary)
  Object.freeze({
    id: 'hub2_merchant_arrival',
    npcId: 'hub2_pell',
    operatorId: 'merchant',
    inkKnot: 'hub2_pell_arrival',
    priority: 10,
  }),
  Object.freeze({
    id: 'hub2_gaffer_arrival',
    npcId: 'hub2_marguerite',
    operatorId: 'gaffer',
    inkKnot: 'hub2_marguerite_arrival',
    priority: 10,
  }),
  Object.freeze({
    id: 'hub2_supervisor_arrival',
    npcId: 'hub2_philippa',
    operatorId: 'supervisor',
    inkKnot: 'hub2_philippa_arrival',
    priority: 10,
  }),

  // Post-Sodium Lightbox clear
  Object.freeze({
    id: 'hub2_merchant_post_sodium',
    npcId: 'hub2_pell',
    operatorId: 'merchant',
    inkKnot: 'hub2_pell_sodium_clear',
    requiredClearedZones: Object.freeze(['sodium_lightbox']),
    priority: 30,
  }),
  Object.freeze({
    id: 'hub2_gaffer_post_sodium',
    npcId: 'hub2_marguerite',
    operatorId: 'gaffer',
    inkKnot: 'hub2_marguerite_sodium_clear',
    requiredClearedZones: Object.freeze(['sodium_lightbox']),
    priority: 20,
  }),
  Object.freeze({
    id: 'hub2_supervisor_post_sodium',
    npcId: 'hub2_philippa',
    operatorId: 'supervisor',
    inkKnot: 'hub2_philippa_sodium_clear',
    requiredClearedZones: Object.freeze(['sodium_lightbox']),
    priority: 20,
  }),

  // Post-Ferrofluid Forge clear
  Object.freeze({
    id: 'hub2_proptable_post_ferrofluid',
    npcId: 'hub2_odalys',
    operatorId: 'proptable',
    inkKnot: 'hub2_odalys_ferrofluid_clear',
    requiredClearedZones: Object.freeze(['ferrofluid_forge']),
    priority: 30,
  }),
  Object.freeze({
    id: 'hub2_dubbing_post_ferrofluid',
    npcId: 'hub2_teddy',
    operatorId: 'dubbing',
    inkKnot: 'hub2_teddy_ferrofluid_clear',
    requiredClearedZones: Object.freeze(['ferrofluid_forge']),
    priority: 30,
  }),
  Object.freeze({
    id: 'hub2_supervisor_post_ferrofluid',
    npcId: 'hub2_philippa',
    operatorId: 'supervisor',
    inkKnot: 'hub2_philippa_ferrofluid_clear',
    requiredClearedZones: Object.freeze(['ferrofluid_forge']),
    priority: 30,
  }),

  // Post-Amber Dew clear
  Object.freeze({
    id: 'hub2_gaffer_post_amber',
    npcId: 'hub2_marguerite',
    operatorId: 'gaffer',
    inkKnot: 'hub2_marguerite_amber_clear',
    requiredClearedZones: Object.freeze(['amber_dew']),
    priority: 40,
  }),

  // All 3 Foundry zones clear -> Outpost III gate authorization
  Object.freeze({
    id: 'hub2_gate_all_zones_clear',
    npcId: 'hub2_ludo',
    operatorId: 'gate',
    inkKnot: 'hub2_ludo_all_zones_clear',
    requiredClearedZones: Object.freeze(['sodium_lightbox', 'ferrofluid_forge', 'amber_dew']),
    priority: 50,
  }),
]);
