import type { SkillActionFlags } from './protocol';
import type { EnemyKind, ItemSlot, SceneId, StationKind, Tier, WeaponClass } from './worldVocab';

type OutpostHubId = 'hub_foundry' | 'hub_gallery' | 'hub_bleach' | 'hub_collapse';
type ChassisProfileId = 'vanguard_breacher' | 'arc_technician' | 'optic_marksman';

/**
 * Debug & Sandbox Console requests. Ordinary commands: queued by the game layer and applied
 * inside step() (`src/sim/debugSandbox.ts`), so a recorded command list replays exactly.
 */
export type DebugCommand =
  | { type: 'debug_build'; profile: ChassisProfileId; level: import('./debugBuilds').DebugLevel }
  | { type: 'debug_jump'; destination: string }
  | {
      type: 'spawn_enemy';
      kind: EnemyKind;
      elite?: boolean;
      count?: number;
      radius?: number;
      trait?: 'volatile';
    }
  | { type: 'clear_enemies' }
  /** Leaves every living enemy at 1 health, so a test can end a fight by its own rules in seconds. */
  | { type: 'weaken_enemies' }
  | { type: 'spawn_item'; tier: Tier; armor?: boolean; weaponClass?: WeaponClass; equip?: boolean }
  | { type: 'grant_currencies'; scrip?: number; tape?: number; redactions?: number; stims?: number }
  | { type: 'level_up'; levels?: number }
  | { type: 'meters'; complianceDelta?: number; frictionDelta?: number; reset?: boolean }
  | { type: 'full_heal' }
  | { type: 'open_exit' }
  | { type: 'paint_burst'; count?: number }
  | { type: 'deploy_scene'; scene: 'tenement' | 'foundry' };

/** One order at the workshop. `affix` is an index into the item's affixes. */
export type WorkshopOrder =
  /** Destroys the item and stores the affix. `replace` gives up the one already in store. */
  | { op: 'extract'; itemId: number; affix: number; replace: boolean }
  /** Puts the stored affix in place of `affix`; a Common gets it added and ignores `affix`. */
  | { op: 'imprint'; itemId: number; affix: number }
  | { op: 'protect'; itemId: number; affix: number }
  | { op: 'overclock'; itemId: number }
  /** Pays for a roll. `take` or `keep` answers it. */
  | { op: 'reroll'; itemId: number; affix: number }
  | { op: 'take'; itemId: number; affix: number; choice: number }
  | { op: 'keep'; itemId: number; affix: number };

/** Debug: while on, the player cannot die and health and energy refill every step. */
export type GodModeCommand = { type: 'god_mode'; on: boolean };

/** UI-originated, deterministic requests. Queued by the game layer, consumed by step() in order. */
export type Command<CraftRequest, ProvingMode> =
  | DebugCommand
  | GodModeCommand
  | { type: 'equip'; itemId: number }
  | { type: 'unequip'; slot: ItemSlot }
  | { type: 'drop'; itemId: number }
  /** Manually pick up a floor gear/item drop by entity id, or the nearest item drop within pickup radius. */
  | { type: 'pickup_item'; dropEntityId?: number }
  | { type: 'useStim' }
  /** What the player said in the finale's conversation; `over` once the story has reached any ending. */
  | {
      type: 'finale';
      say:
        | 'address_done'
        | 'listen'
        | 'listened'
        | 'raise'
        | 'refuse'
        | 'quiet'
        | 'courtesy'
        | 'audit'
        | 'over';
    }
  /** Vendor stock index at the given station. */
  | { type: 'buy'; station: StationKind; index: number }
  | { type: 'buyback'; itemId: number }
  | { type: 'mark_junk'; through: Tier }
  | { type: 'clear_junk' }
  | { type: 'sell'; itemId: number }
  /** Vending machine pull. */
  | { type: 'gamble' }
  /** Prop Table: scrap an item into Tape & Bolts. */
  | { type: 'scrap'; itemId: number }
  /** Prop Table: raise calibration by one. */
  | { type: 'calibrate'; itemId: number }
  /** Reforge Terminal: confirm the workshop preview that carries this token. */
  | { type: 'workshop'; order: WorkshopOrder; token: number }
  /** Put a lens gem or cue core (an inventory item) into a Rig Frame socket. */
  | { type: 'socket'; frameId: number; gemId: number }
  /** Remove a socketed lens gem or cue core from a Rig Frame back into the bag. */
  | { type: 'unsocket'; frameId: number; socketSlot: 'lens' | 'cue' }
  /** Assign a granted skill to one of hotbar slots 0..3, or clear it with null. */
  | { type: 'assign_skill'; slot: number; skillId: string | null }
  /** Swap two hotbar skill slots (0..3). */
  | { type: 'swap_skill_slots'; a: number; b: number }
  /** Toggle protection lock on an inventory item so it cannot be scrapped, sold, or dropped. */
  | { type: 'toggle_lock'; itemId: number }
  /** Toggle junk flag on an unequipped bag item (rejected if item is locked). */
  | { type: 'toggle_junk'; itemId: number }
  /** Atomically salvage all unlocked junk items in the bag into Scrip and Tape & Bolts. */
  | { type: 'salvage_junk' }
  /** Apply deterministic ailment buildup or stacks to the player. */
  | { type: 'apply_ailment'; ailment: 'burn' | 'poison' | 'shock'; amount: number }
  /** Switch the hub Proving Bay target configuration. */
  | { type: 'proving_mode'; mode: ProvingMode | 'cycle' }
  /** Start or leave the trial of the active chassis in the Proving Bay of Outpost-04. */
  | { type: 'proving_trial'; action: 'start' | 'leave' }
  /** Take an operator on the line for the next scaled replay, or nobody (outposts only, after 15 clears). */
  | { type: 'choose_partner'; operator: 'kroll' | 'solis' | 'pell' | null }
  /** Calibration Bench: reconfigure the active Chassis Profile in the Hub. */
  | { type: 'respec_chassis'; profileId: ChassisProfileId }
  /** Outpost stash locker, loadout presets, quick services and bounty board (hub only, `hubStorage.ts`). */
  | { type: 'stash_deposit'; itemId: number }
  | { type: 'recovery_take'; itemId: number }
  | { type: 'stash_withdraw'; tab: number; slot: number }
  | { type: 'stash_tab'; tab: number }
  | { type: 'loadout_save'; slot: number }
  | { type: 'loadout_apply'; slot: number }
  | { type: 'quick_prep' }
  | { type: 'bulk_scrap'; quote: string }
  | { type: 'bounty_claim'; bountyId: string }
  /** Outpost II (`hub_foundry`) services & heat-shield calibration. */
  | { type: 'outpost2_upgrade_restock' }
  | { type: 'outpost2_buy_consumable'; itemId: string }
  | { type: 'outpost2_repair' }
  | { type: 'outpost2_calibrate_shield'; tier: 1 | 2 | 3 }
  /** Services of Outposts II to V (`systems/outpostCommands.ts`). Refused in any other outpost. */
  | {
      type: 'outpost_buy';
      hubId: 'hub_gallery' | 'hub_bleach' | 'hub_collapse';
      offerIndex: number;
    }
  | { type: 'outpost_craft'; hubId: OutpostHubId; request: CraftRequest }
  | { type: 'outpost_restock'; hubId: OutpostHubId }
  /** Deploy into a Sector 1 zone from the gate of Outpost-04; locked zones are refused. */
  | {
      type: 'deploy_sector1_zone';
      zoneId: 'corroded_noir' | 'subdeck_media' | 'cyanotype_vault';
    }
  /** Deploy straight into a Sector 2 zone from Outpost II. */
  | {
      type: 'deploy_sector2_zone';
      zoneId: 'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew';
      floorIndex?: number;
    }
  /**
   * Deploy into a Zone from the gate of its own outpost, or into any cleared one after all 15 first clears;
   * locked Zones are refused. `contract` is the id of an offer on the replay board.
   */
  | { type: 'deploy_zone'; zoneId: string; contract?: string | undefined }
  /** Enter the finale from the gate of Outpost V. Carries what only the story knows; the gate checks it. */
  | {
      type: 'deploy_finale';
      chapter15Told: boolean;
      knowledge: number;
      chapterTold?: boolean;
      sovereignRisen?: boolean;
      /** An ending was reached, a refusal included. */
      freeRoam?: boolean;
    }
  /** Travel directly between unlocked Outpost hubs. */
  | {
      type: 'travel_hub';
      hubId: 'projection_sanctuary' | 'hub_foundry' | 'hub_gallery' | 'hub_bleach' | 'hub_collapse';
    }
  /** Leave through the gate or the sector exit. */
  | { type: 'travel'; to: SceneId; depth?: number }
  | { type: 'respawn'; retryFloor?: boolean };

/** Scenes the simulation can hold. 'stacks' holds the finale and the Debug previews of Sectors III to V. */
export type { SceneId };

/** Device-independent input for one simulation step. Systems read actions, never raw keys. */
export interface Actions<TCommand> extends SkillActionFlags {
  /** Movement intent in world space on the ground plane, each axis in -1..1 (x east, z south). */
  moveX: number;
  moveZ: number;
  /** World point the player aims at (mouse on the ground plane). */
  aimX: number;
  aimZ: number;
  /** Held: primary attack. */
  attack: boolean;
  /** Pressed this step: dodge roll toward the move intent (or facing). */
  dodge: boolean;
  /** Pressed this step: interact with the nearest station, drop or exit. */
  interact: boolean;
  autoPickupScrip?: boolean;
  openStation?: StationKind | null;
  /** Pressed this step: activate hotbar skill slots 1..4. */
  skill1: boolean;
  skill2: boolean;
  skill3: boolean;
  skill4: boolean;
  /** The current move order came from the map. */
  waypointTravel?: boolean;
  /** Optional click-to-move goal; null means none. Cleared by the sim on arrival or on WASD input. */
  moveTo: { x: number; z: number; smooth?: boolean } | null;
  /** Consumed (emptied) by step(). */
  commands: TCommand[];
}

export interface CommandResult {
  readonly id: number;
  readonly ok: boolean;
}

export interface TickResult<TEvent> {
  readonly events: readonly TEvent[];
  readonly targetCleared: boolean;
}
