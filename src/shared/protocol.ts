/**
 * Shared simulation-to-engine protocol contracts (skill flags, item references, sim events).
 *
 * Zero external or layer dependencies beyond `./worldVocab` and `./ailments`.
 */
import type { EnemyAilmentId, EnemyAilmentSimEvent } from './ailments';
import type { SupportRoleEvent } from './supportRoles';
import type {
  EnemyKind,
  FinaleCue,
  ItemKind,
  PaintId,
  SceneId,
  SilenceBeat,
  StationKind,
  Tier,
  WeaponClass,
} from './worldVocab';

/** Hotbar skill trigger flags populated by input devices and consumed by simulation actions. */
export interface SkillActionFlags {
  skill1: boolean;
  skill2: boolean;
  skill3: boolean;
  skill4: boolean;
}

/** Minimal item shape needed by engine consumers (e.g. audio event routing). */
export interface ItemRef {
  readonly kind: ItemKind;
  readonly weaponClass: WeaponClass | null;
}

/**
 * One-shot facts emitted by step() for rendering, audio and HUD feedback.
 * Cosmetic consumers only: nothing reads events back into the simulation.
 * Entity ids are koota entity numbers.
 */
export type SimEvent<TItem extends ItemRef = ItemRef> =
  | { type: 'level'; scene: SceneId; depth: number }
  | {
      type: 'swing';
      toolBase?: string;
      entity: number;
      weapon: string;
      x: number;
      z: number;
      angle: number;
      arc: number;
      range: number;
    }
  | { type: 'shot'; entity: number; weapon: string; x: number; z: number; angle: number }
  | {
      type: 'telegraph';
      entity: number;
      kind: EnemyKind;
      x: number;
      z: number;
      angle: number;
      arc: number;
      range: number;
      steps: number;
      archetype?: string;
      phase?: 1 | 2 | 3;
      invulnTicks?: number;
    }
  | {
      type: 'hit';
      /** Presentation details for the impact sound. */
      surface?: 'armour' | 'flesh' | 'shield';
      staggered?: boolean;
      target: number;
      x: number;
      z: number;
      amount: number;
      crit: boolean;
      player: boolean;
      killed: boolean;
      /** Presentation only. A critical hit on the player: what did it. */
      heavy?: 'melee' | 'shockwave' | 'laser' | 'projectile' | 'explosion' | 'hazard' | 'ailment';
      /** Presentation only. Direct contact with exploding cover or a floor hazard. */
      environment?: true;
      /** Presentation only. The damage type of a hit on an enemy; none: physical. */
      element?: EnemyAilmentId;
      dirX?: number;
      dirZ?: number;
    }
  | {
      type: 'death';
      entity: number;
      kind: EnemyKind;
      x: number;
      z: number;
      elite: boolean;
      archetype?: string;
    }
  | { type: 'playerDeath'; x: number; z: number }
  | { type: 'dodge'; x: number; z: number; angle: number }
  /** A dodge evaded a strike at the last moment and got `energy` back. The place is where it began. */
  | { type: 'preciseDodge'; x: number; z: number; energy: number }
  | { type: 'step'; x: number; z: number; surface: number; wet: boolean; foot: 'l' | 'r' }
  | {
      type: 'splat';
      x: number;
      z: number;
      radius: number;
      paint: PaintId;
      angle: number;
      streak: number;
      kill?: true;
    }
  | { type: 'paintExpire'; col: number; row: number; paint: PaintId }
  | { type: 'foam'; x: number; z: number }
  | { type: 'wake'; pack: number; x: number; z: number; count: number }
  | {
      type: 'drop';
      gear?: 'weapon' | 'armor';
      entity: number;
      x: number;
      z: number;
      tier: Tier | 0;
      what: 'item' | 'scrip' | 'stim' | 'tape' | 'redaction';
    }
  | {
      type: 'pickup';
      entity?: number;
      what: 'item' | 'scrip' | 'stim' | 'tape' | 'redaction';
      amount: number;
      item: TItem | null;
      x: number;
      z: number;
    }
  | { type: 'propBreak'; kind: string; x: number; z: number }
  /** `contained`: seen only where it happens, without a flash over the whole screen. */
  | { type: 'explosion'; x: number; z: number; radius: number; contained?: boolean }
  | { type: 'static'; x: number; z: number; radius: number }
  /** A relic or gem effect acted at x, z; `line` runs from there to its end point. */
  | {
      type: 'relic';
      effect: string;
      x: number;
      z: number;
      radius: number;
      line?: { x: number; z: number };
    }
  /**
   * Something the hero set off away from the swing or the cast itself: the light cone of a Prop-Tool, or a
   * skill that acts later or for a while. `angle` and `arc` only for the cone.
   */
  | {
      type: 'heroEffect';
      effect: 'strobe' | 'mark' | 'strike' | 'guard' | 'return' | 'zone' | 'boost' | 'arc';
      x: number;
      z: number;
      radius: number;
      angle?: number;
      arc?: number;
      /** Where the spark of a melee finisher ends; only for `arc`. */
      line?: { x: number; z: number };
    }
  | { type: 'stim' }
  /** A level-up raised the highest rarity the player can find. */
  | { type: 'zoneFinds'; count: number; best: Tier }
  | { type: 'rarityUnlock'; tier: Tier }
  /** One grant, ordered by level. Passive and skill ids are native, rarity ids use tier:N. */
  | { type: 'levelUp'; from: number; to: number; unlocks: readonly string[] }
  /** A survival passive acted on the hero. Per-hit and per-kill passives report here too. */
  | {
      type: 'passiveProc';
      passiveId: string;
      phase: 'proc' | 'expire' | 'deflect' | 'cheatDeath';
      value: number;
      cooldownSteps: number;
    }
  | { type: 'equip'; item: TItem }
  | {
      type: 'vendor';
      station: StationKind;
      action: 'buy' | 'sell' | 'gamble' | 'scrap' | 'calibrate' | 'reroll' | 'socket' | 'denied';
      item: TItem | null;
    }
  | { type: 'compliance'; delta: number; reason: string }
  | { type: 'friction'; delta: number; reason: string }
  | { type: 'bark'; speaker: string; line: string }
  | { type: 'exitOpen'; x: number; z: number }
  /** A broken outpost detail was restored; `site` is the outpost. */
  | { type: 'outpost_repair'; site: string; x: number; z: number }
  /** A rogue inspector: announced before contact, or beaten, `met` when it was done as asked. */
  | { type: 'inspector'; action: 'warn' | 'beaten' | 'met'; x: number; z: number }
  /** A chassis trial of the Proving Bay. `warn` and `strike` lie at the mark, the others at the hero. */
  | {
      type: 'trial';
      cue: 'begin' | 'warn' | 'strike' | 'beat' | 'slip' | 'cleared' | 'retry' | 'done' | 'left';
      x: number;
      z: number;
    }
  | {
      type: 'hazard';
      kind:
        | 'ferro_surge'
        | 'vent_telegraph'
        | 'vent_erupt'
        | 'thermal_warning'
        | 'thermal_overheat'
        | 'heat_shield_absorb'
        | 'heat_shield_expired'
        | 'coolant_used'
        | 'cleats_on'
        | 'cleats_off'
        | 'power_warning'
        | 'power_surge';
      zoneId?: string;
      x?: number;
      z?: number;
      radius?: number;
      value?: number;
    }
  | {
      type: 'enemy_ability';
      archetype:
        | 'foundry_smelter'
        | 'ferrofluid_hound'
        | 'sodium_arc_drone'
        | 'slag_brute'
        | 'refractive_sentinel'
        | 'prism_caster'
        | 'optic_stalker'
        | 'monolith_warden'
        | 'drafting_drone'
        | 'cryo_lock_warden'
        | 'vellum_phantom'
        | 'monochrome_auditor'
        | 'synaptic_weaver'
        | 'astrolabe_arbiter'
        | 'void_fracture_hound'
        | 'pale_sovereign';
      action:
        | 'crucible'
        | 'lunge'
        | 'chain_arc'
        | 'armor_slam'
        | 'deflect'
        | 'bolt_refraction'
        | 'barrier_deploy'
        | 'suppression_volley'
        | 'cryo_pulse'
        | 'ambush'
        | 'drain'
        | 'blink'
        | 'tether'
        | 'barrage'
        | 'shield'
        | 'pounce'
        | 'distortion'
        | 'singularity_core_overload';
      x: number;
      z: number;
      tx?: number;
      tz?: number;
    }
  | {
      type: 'outpost_service';
      hubId: 'hub_foundry' | 'hub_gallery' | 'hub_bleach' | 'hub_collapse';
      action:
        | 'restock_tier'
        | 'repair'
        | 'heat_shield'
        | 'craft'
        | 'restock'
        | 'buy'
        | 'calibrate'
        | 'denied';
      tier?: number;
      recipeId?: string;
      /** Why a denied service was refused. */
      reason?: string;
    }
  | {
      type: 'aggro' | 'attack' | 'hurt' | 'move' | 'phase';
      kind: string;
      archetype?: string;
      phase?: 1 | 2 | 3;
      invulnTicks?: number;
      x?: number;
      z?: number;
    }
  | {
      type: 'boss';
      action: 'spawn' | 'telegraph' | 'attack' | 'phase' | 'death';
      kind: string;
      archetype?: string;
      phase?: 1 | 2 | 3;
      invulnTicks?: number;
      x?: number;
      z?: number;
    }
  | EnemyAilmentSimEvent
  | SupportRoleEvent
  | { type: 'finale'; cue: FinaleCue }
  | { type: 'finaleBeat'; beat: SilenceBeat }
  | { type: 'affix'; affix: string; archetype?: string; x?: number; z?: number };

export type SimEventType = SimEvent['type'];
