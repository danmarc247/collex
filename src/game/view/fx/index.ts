/**
 * The combat effects layer: routes simulation events to particles, decals, trails and light
 * flashes, and draws projectiles and loot from the ECS. Everything is pooled and instanced:
 * two sprite batches, two decal batches, one beam mesh, up to five drop meshes, one canister mesh
 * and two or three point lights, whatever happens on screen.
 *
 * Owned by the actors view (createActorsView); survives level changes (clear() on `level`).
 */
import * as THREE from 'three/webgpu';
import { gameBus } from '../../../engine/bus';
import type { Quality } from '../../../engine/quality';
import type { BossAttackInstance, BossPatternId } from '../../../sim/ai/bossChoreography';
import type { SimEvent } from '../../../sim/events';
import type { EnemyKind } from '../../../sim/level';
import type { Sim } from '../../../sim/sim';
import { getActiveLiveBossTelegraphs, getActivePhaseShiftRings } from '../../../sim/systems/bossChoreography';
import { AuraMarks } from './auraMarks';
import {
  type BossTelegraphActivateOptions,
  type BossTelegraphRenderer,
  type BossTelegraphRendererOptions,
  createBossTelegraphRenderer,
  createPhaseShiftShockwaveRenderer,
  createSector2BossTelegraphRenderer,
  type PhaseShiftShockwaveRenderer,
  type Sector2BossTelegraphRenderer,
} from './bossTelegraphs';
import {
  type BossDeathArchetype,
  createDeathChoreographyFrame,
  type DeathChoreographyFrame,
  type DeathChoreographyPhase,
  evaluateBossDeathChoreography,
  evaluateRareDeathChoreography,
  getBossDeathDurationS,
  getRareDeathDurationS,
  RARE_DEATH_VARIANTS,
  type RareDeathVariant,
} from './deathChoreography';
import { DECAL, DecalBatch, decalSpec } from './decals';
import { Drops } from './drops';
import { BLEED, CAPACITY, PAINT_COLOR, PAL, TELEGRAPH } from './fx-tuning';
import { FlashLights } from './lights';
import { Particles } from './particles';
import { Projectiles } from './projectiles';
import { createQuarksFx, type QuarksFx } from './quarks';
import { type CameraBasis, CosmeticRng } from './shared';
import { SpriteBatch } from './sprites';
import { Telegraphs } from './telegraphs';
import { Trails } from './trails';
import { WorldTextLayer } from './worldText';

export type DeathRarity = 'boss' | 'rare';

export interface StartDeathChoreographyOptions {
  entity?: number;
  x: number;
  z: number;
  rarity: DeathRarity;
  kind?: EnemyKind;
  bossArchetype?: BossDeathArchetype;
  rareVariant?: RareDeathVariant;
}

export interface DeathChoreographyCallbacks {
  onShake?: (intensity: number) => void;
  onFoley?: (cue: string, x: number, z: number) => void;
  onBurst?: (x: number, y: number, z: number, color: number, count: number) => void;
  onLootEject?: (x: number, z: number, rarity: DeathRarity) => void;
  onComplete?: (entity: number, rarity: DeathRarity) => void;
}

export interface FxDeathOptions {
  reducedMotion?: boolean;
  bossArchetype?: BossDeathArchetype;
  callbacks?: DeathChoreographyCallbacks | null;
}

export function rareDeathVariantForKind(kind: EnemyKind | undefined, entity = 0): RareDeathVariant {
  switch (kind) {
    case 'runner':
      return 'sheared_scanline_collapse';
    case 'heretic':
      return 'filigree_ink_unravel';
    case 'drone':
      return 'capacitor_arc_shortout';
    case 'enforcer':
      return 'thermal_slag_meltdown';
    default: {
      const idx = Math.abs(entity | 0) % RARE_DEATH_VARIANTS.length;
      return RARE_DEATH_VARIANTS[idx] ?? 'sheared_scanline_collapse';
    }
  }
}

const MAX_DEATH_SLOTS = 8;
const MAX_PROP_SCUFFS = 64;
const PROP_SCUFF_LIFE_S = 16;

type PropFxMaterial = 'wood' | 'metal' | 'electronic';

const PROP_FX_MATERIAL: Record<string, PropFxMaterial> = {
  crate: 'wood',
  table: 'wood',
  chair: 'wood',
  office_chair: 'wood',
  plywood_flat: 'wood',
  locker: 'metal',
  cart: 'metal',
  cable_spool: 'metal',
  barrel_red: 'metal',
  barrel: 'metal',
  dumpster: 'metal',
  pipe: 'metal',
  scaffold: 'metal',
  ac_unit: 'metal',
  telescreen: 'electronic',
  terminal: 'electronic',
  floodlight_stand: 'electronic',
  camera_post: 'electronic',
  vending: 'electronic',
  booth: 'electronic',
};

interface PropScuff {
  active: boolean;
  x: number;
  z: number;
  angle: number;
  radius: number;
  color: number;
  t0: number;
}

interface DeathSlot {
  active: boolean;
  seq: number;
  entity: number;
  rarity: DeathRarity;
  bossArchetype: BossDeathArchetype;
  rareVariant: RareDeathVariant;
  x: number;
  z: number;
  elapsedS: number;
  durationS: number;
  lastPhase: DeathChoreographyPhase | null;
  overloadFired: boolean;
  collapseFired: boolean;
  dissolveFired: boolean;
  lootEjected: boolean;
  readonly frame: DeathChoreographyFrame;
  readonly coreMat: THREE.MeshBasicNodeMaterial;
  readonly ringMat: THREE.MeshBasicNodeMaterial;
  readonly coreMesh: THREE.Mesh;
  readonly ringMesh: THREE.Mesh;
}

/** What the effects need to know about actors (supplied by the actors view). */
export interface ActorLookup {
  /** World position of an entity's visual, false when unknown. */
  position(entity: number, out: { x: number; z: number }): boolean;
  /** Enemy kind of an entity (alive or corpse), null for the player or unknown. */
  kind(entity: number): EnemyKind | null;
  /** True while the entity can still strike (alive, winding up or striking). */
  canStrike(entity: number): boolean;
  player: { x: number; z: number; ok: boolean };
}

function isSector2BossDeathArchetype(archetype: string | undefined): boolean {
  return (
    archetype === 'cobalt_leviathan' ||
    archetype === 'monolith_arbiter' ||
    archetype === 'copper_oxide_king' ||
    archetype === 'copper_oxide_prime' ||
    archetype === 'amber_hydra' ||
    archetype === 'amber_manifold'
  );
}

export class Fx {
  readonly group = new THREE.Group();
  readonly spritesAdd: SpriteBatch;
  readonly spritesAlpha: SpriteBatch;
  readonly decalsAlpha: DecalBatch;
  readonly decalsAdd: DecalBatch;
  readonly particles: Particles;
  readonly telegraphs = new Telegraphs();
  private auraMarks = new AuraMarks();
  readonly bossTelegraphs: BossTelegraphRenderer;
  readonly sector2Telegraphs: Sector2BossTelegraphRenderer;
  readonly phaseShiftRings: PhaseShiftShockwaveRenderer;
  readonly trails = new Trails();
  readonly projectiles: Projectiles;
  readonly drops: Drops;
  readonly lights: FlashLights;
  readonly worldText: WorldTextLayer;
  readonly quarks: QuarksFx;
  private rng = new CosmeticRng(7);
  private countMul: number;
  private time = 0;
  /** Paint colour of the latest splat per position this frame (hit droplets match the floor). */
  private splatPaint = -1;
  private look: ActorLookup | null = null;
  private reducedMotion = false;
  private bossArchetype: BossDeathArchetype = 'ochre_sovereign';
  private deathCallbacks: DeathChoreographyCallbacks | null = null;
  private readonly deathGroup = new THREE.Group();
  private readonly deathCoreGeo: THREE.BufferGeometry;
  private readonly deathRingGeo: THREE.BufferGeometry;
  private readonly deathSlots: DeathSlot[] = [];
  private readonly deathDecal = decalSpec();
  private readonly propScuffs: PropScuff[] = [];
  private propScuffCursor = 0;
  private readonly scuffDecal = decalSpec();
  private readonly deathBurstPayload = { x: 0, y: 0, z: 0, color: 0xffffff, count: 0 };
  private deathSeq = 0;
  private hadLiveSector1Telegraph = false;
  private hadLiveSector2Telegraph = false;
  private disposed = false;
  private readonly cancelCheck = (ent: number): void => {
    if (this.look && !this.look.canStrike(ent)) this.telegraphs.cancel(ent, this.time);
  };
  private readonly onStrike = (x: number, z: number, range: number, arc: number): void => {
    if (arc >= Math.PI * 2 - 0.01) {
      this.trails.shock('slam', x, z, range, this.time);
      this.particles.burst('slamDust', x, 0.2, z, 0, -1, this.countMul);
    }
  };

  constructor(
    quality: Quality,
    propMaterial: THREE.Material,
    tintedMaterial: (t: THREE.InstancedBufferAttribute) => THREE.Material,
    bossTelegraphOptions?: BossTelegraphRendererOptions,
    deathOptions?: FxDeathOptions,
  ) {
    const cap = CAPACITY[quality.tier];
    this.group.name = 'fx';
    this.countMul = quality.tier === 'low' ? 0.6 : quality.tier === 'mid' ? 1 : 1.3;
    this.reducedMotion = deathOptions?.reducedMotion ?? false;
    this.bossArchetype = deathOptions?.bossArchetype ?? 'ochre_sovereign';
    this.deathCallbacks = deathOptions?.callbacks ?? null;
    this.spritesAdd = new SpriteBatch(cap.sprites, true, 'add');
    this.spritesAlpha = new SpriteBatch(Math.round(cap.sprites * 0.6), false, 'alpha');
    this.decalsAlpha = new DecalBatch(cap.decals, false, 'alpha', TELEGRAPH.color, TELEGRAPH.stripe);
    this.decalsAdd = new DecalBatch(cap.decals, true, 'add');
    this.particles = new Particles(cap.particles, this.rng);
    this.bossTelegraphs = createBossTelegraphRenderer(bossTelegraphOptions);
    this.sector2Telegraphs = createSector2BossTelegraphRenderer({
      resolution: bossTelegraphOptions?.resolution,
    });
    this.phaseShiftRings = createPhaseShiftShockwaveRenderer({
      resolution: bossTelegraphOptions?.resolution,
    });
    this.projectiles = new Projectiles(propMaterial);
    this.drops = new Drops(tintedMaterial, 128, cap.beams);
    this.lights = new FlashLights(cap.lights);
    this.worldText = new WorldTextLayer(quality.tier === 'low' ? 18 : 36);
    this.quarks = createQuarksFx(this.group as unknown as THREE.Scene);

    for (let i = 0; i < MAX_PROP_SCUFFS; i++) {
      this.propScuffs.push({
        active: false,
        x: 0,
        z: 0,
        angle: 0,
        radius: 0.7,
        color: 0x1c1c1e,
        t0: 0,
      });
    }

    this.deathGroup.name = 'fx_death_choreography';
    this.deathCoreGeo = new THREE.IcosahedronGeometry(0.45, 1);
    this.deathRingGeo = new THREE.TorusGeometry(0.85, 0.045, 6, 24);
    this.deathRingGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_DEATH_SLOTS; i++) {
      const coreMat = new THREE.MeshBasicNodeMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      coreMat.name = `fx_death_core_${i}`;
      const ringMat = new THREE.MeshBasicNodeMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      ringMat.name = `fx_death_ring_${i}`;
      const coreMesh = new THREE.Mesh(this.deathCoreGeo, coreMat);
      coreMesh.name = `fx_death_core_${i}`;
      coreMesh.visible = false;
      coreMesh.frustumCulled = false;
      const ringMesh = new THREE.Mesh(this.deathRingGeo, ringMat);
      ringMesh.name = `fx_death_ring_${i}`;
      ringMesh.visible = false;
      ringMesh.frustumCulled = false;
      this.deathGroup.add(coreMesh, ringMesh);
      this.deathSlots.push({
        active: false,
        seq: 0,
        entity: -1,
        rarity: 'rare',
        bossArchetype: 'ochre_sovereign',
        rareVariant: 'sheared_scanline_collapse',
        x: 0,
        z: 0,
        elapsedS: 0,
        durationS: 0.6,
        lastPhase: null,
        overloadFired: false,
        collapseFired: false,
        dissolveFired: false,
        lootEjected: false,
        frame: createDeathChoreographyFrame(),
        coreMat,
        ringMat,
        coreMesh,
        ringMesh,
      });
    }

    this.group.add(
      this.decalsAlpha.mesh,
      this.decalsAdd.mesh,
      this.spritesAlpha.mesh,
      this.spritesAdd.mesh,
      this.bossTelegraphs.group,
      this.sector2Telegraphs.group,
      this.phaseShiftRings.group,
      this.deathGroup,
      this.projectiles.canisters,
      this.drops.group,
      this.lights.group,
      this.worldText.group,
    );
  }

  get activeDeathCount(): number {
    let n = 0;
    for (let i = 0; i < this.deathSlots.length; i++) {
      if (this.deathSlots[i]?.active) n++;
    }
    return n;
  }

  /** *Reduce flashing* also calms the death sequences and switches the flash lights off. */
  setReducedMotion(on: boolean, reduceFlashing = false): void {
    this.reducedMotion = on || reduceFlashing;
    this.lights.enabled = !reduceFlashing;
  }

  setBossArchetype(archetype: BossDeathArchetype): void {
    this.bossArchetype = archetype;
  }

  setDeathCallbacks(callbacks: DeathChoreographyCallbacks | null): void {
    this.deathCallbacks = callbacks;
  }

  /** Starts a pooled 3D Boss or Rare death choreography (zero per-frame allocations). */
  startDeathChoreography(opts: StartDeathChoreographyOptions): boolean {
    if (this.disposed) return false;
    const entity = opts.entity ?? -1;
    let freeSlot: DeathSlot | null = null;
    let oldestSlot: DeathSlot | null = null;
    for (let i = 0; i < this.deathSlots.length; i++) {
      const s = this.deathSlots[i];
      if (!s) continue;
      if (s.active) {
        if (entity >= 0 && s.entity === entity) return false;
        if (
          !oldestSlot ||
          s.frame.progress > oldestSlot.frame.progress ||
          (s.frame.progress === oldestSlot.frame.progress && s.seq < oldestSlot.seq)
        ) {
          oldestSlot = s;
        }
      } else if (!freeSlot) {
        freeSlot = s;
      }
    }
    const slot = freeSlot ?? oldestSlot;
    if (!slot) return false;

    slot.active = true;
    slot.seq = ++this.deathSeq;
    slot.entity = entity;
    slot.rarity = opts.rarity;
    slot.bossArchetype = opts.bossArchetype ?? this.bossArchetype;
    slot.rareVariant = opts.rareVariant ?? rareDeathVariantForKind(opts.kind, entity);
    slot.x = opts.x;
    slot.z = opts.z;
    slot.elapsedS = 0;
    slot.durationS =
      opts.rarity === 'boss'
        ? getBossDeathDurationS(slot.bossArchetype)
        : getRareDeathDurationS(slot.rareVariant);
    slot.lastPhase = null;
    slot.overloadFired = false;
    slot.collapseFired = false;
    slot.dissolveFired = false;
    slot.lootEjected = false;
    slot.coreMesh.visible = false;
    slot.ringMesh.visible = false;

    if (slot.rarity === 'boss') {
      evaluateBossDeathChoreography(slot.bossArchetype, 0, this.reducedMotion, slot.frame);
    } else {
      evaluateRareDeathChoreography(slot.rareVariant, 0, this.reducedMotion, slot.frame);
    }
    return true;
  }

  /** Returns the current evaluated choreography frame for an active entity, or null. */
  getDeathFrame(entity: number): Readonly<DeathChoreographyFrame> | null {
    if (entity < 0) return null;
    for (let i = 0; i < this.deathSlots.length; i++) {
      const s = this.deathSlots[i];
      if (s?.active && s.entity === entity) return s.frame;
    }
    return null;
  }

  /** Iterates active entity-linked death choreographies without allocating. */
  forEachActiveDeath(cb: (entity: number, frame: Readonly<DeathChoreographyFrame>) => void): void {
    for (let i = 0; i < this.deathSlots.length; i++) {
      const s = this.deathSlots[i];
      if (s?.active && s.entity >= 0) cb(s.entity, s.frame);
    }
  }

  setWorldTextEnabled(on: boolean): void {
    this.worldText.setEnabled(on);
  }

  /** Triggers one of the pooled 3D End Boss telegraph patterns. */
  triggerBossTelegraph(pattern: BossPatternId, opts?: BossTelegraphActivateOptions): void {
    this.bossTelegraphs.activate(pattern, opts);
  }

  /** Syncs the 3D End Boss telegraph renderer with a `BossAttackInstance` (or clears when `null`). */
  syncBossTelegraph(attack: BossAttackInstance | null, progress?: number): void {
    this.bossTelegraphs.syncAttack(attack, progress);
  }

  /** Updates viewport resolution for screen/world-sized line telegraphs with zero allocations. */
  resize(width: number, height: number): void {
    this.bossTelegraphs.resize(width, height);
    this.sector2Telegraphs.resize(width, height);
    this.phaseShiftRings.resize(width, height);
  }

  /** Syncs live Sector 1/2 boss telegraphs and phase-shift shockwave rings from ECS state. */
  syncLiveBossState(sim: Sim, time: number): void {
    if (this.disposed) return;
    this.time = time;
    const rings = getActivePhaseShiftRings(sim.world);
    this.phaseShiftRings.sync(rings);

    const liveTelegraphs = getActiveLiveBossTelegraphs(sim.world);
    const active = liveTelegraphs[0] ?? null;
    if (!active) {
      if (this.hadLiveSector1Telegraph) {
        this.bossTelegraphs.clear();
        this.hadLiveSector1Telegraph = false;
      }
      if (this.hadLiveSector2Telegraph) {
        this.sector2Telegraphs.clear();
        this.hadLiveSector2Telegraph = false;
      }
      return;
    }

    const isSector2 =
      Boolean(active.capstonePattern) ||
      Boolean(active.sector2ZoneId) ||
      isSector2BossDeathArchetype(active.bossArchetype);
    if (isSector2) {
      this.sector2Telegraphs.syncLiveTelegraph(active);
      this.hadLiveSector2Telegraph = true;
      if (this.hadLiveSector1Telegraph) {
        this.bossTelegraphs.clear();
        this.hadLiveSector1Telegraph = false;
      }
    } else {
      this.bossTelegraphs.syncAttack(active.attack, active.progress);
      this.hadLiveSector1Telegraph = true;
      if (this.hadLiveSector2Telegraph) {
        this.sector2Telegraphs.clear();
        this.hadLiveSector2Telegraph = false;
      }
    }
  }

  /** Turns this frame's events into effects. `time` is FrameInfo.time. */
  onEvents(events: readonly SimEvent[], time: number, look: ActorLookup): void {
    const P = this.particles;
    const m = this.countMul;
    this.time = time;
    this.splatPaint = -1;
    for (const e of events) {
      switch (e.type) {
        case 'telegraph':
          this.telegraphs.add(e, time);
          break;
        case 'swing':
          this.trails.swing(e.x, e.z, e.angle, e.arc, e.range, e.weapon, time);
          break;
        case 'shot': {
          const fx = e.x + Math.sin(e.angle) * 0.9;
          const fz = e.z + Math.cos(e.angle) * 0.9;
          P.burst('muzzle', fx, 1.15, fz, e.angle, -1, 1);
          P.burst('muzzleSparks', fx, 1.15, fz, e.angle, -1, m);
          this.lights.flash('muzzle', fx, fz, time);
          break;
        }
        case 'splat': {
          this.splatPaint = PAINT_COLOR[e.paint] ?? PAL.crimson;
          if (e.streak > 0) P.burst('paint', e.x, 0.9, e.z, e.angle, this.splatPaint, m * 0.8);
          break;
        }
        case 'hit': {
          const kind = look.kind(e.target);
          let ang = 0;
          if (e.player) {
            ang = this.rng.next() * Math.PI * 2;
          } else if (look.player.ok) {
            ang = Math.atan2(e.x - look.player.x, e.z - look.player.z);
          }
          if (kind === 'drone') {
            P.burst('sparks', e.x, 1.6, e.z, ang, -1, m * (e.killed ? 1.6 : 0.8));
          } else {
            const col = e.player
              ? PAL.crimson
              : this.splatPaint >= 0
                ? this.splatPaint
                : kind
                  ? BLEED[kind]
                  : PAL.crimson;
            P.burst(e.killed ? 'paintKill' : 'paint', e.x, 1.0, e.z, ang, col, m * (e.crit ? 1.5 : 1));
            P.burst('sparks', e.x, 1.1, e.z, ang, e.crit ? PAL.amber : PAL.white, m * (e.crit ? 1.1 : 0.45));
            if (e.crit || e.killed)
              this.trails.shock(e.crit ? 'static' : 'slam', e.x, e.z, e.crit ? 1.1 : 0.75, time);
          }
          const amt = Math.max(1, Math.round(e.amount));
          if (e.player) {
            this.worldText.spawn(`-${amt}`, e.x, 1.85, e.z, 'hurt', time, this.rng.next());
          } else if (e.crit) {
            this.worldText.spawn(`CRIT ${amt}!`, e.x, 1.75, e.z, 'crit', time, this.rng.next());
          } else {
            this.worldText.spawn(`${amt}`, e.x, 1.55, e.z, 'hit', time, this.rng.next());
          }
          if (!e.player && e.killed && kind === 'understudy') {
            this.startDeathChoreography({
              entity: e.target,
              x: e.x,
              z: e.z,
              rarity: 'boss',
              kind,
              bossArchetype: this.bossArchetype,
            });
          }
          break;
        }
        case 'death': {
          if (e.kind === 'drone') {
            P.burst('sparks', e.x, 1.4, e.z, 0, -1, m * 1.5);
            P.burst('smoke', e.x, 1.2, e.z, 0, -1, m * 0.4);
            this.lights.flash('zap', e.x, e.z, time);
          }
          if (e.kind === 'understudy') {
            const deathArchetype: BossDeathArchetype = isSector2BossDeathArchetype(e.archetype)
              ? 'cobalt_leviathan'
              : this.bossArchetype;
            this.trails.shock('elite', e.x, e.z, 2, time);
            this.worldText.spawn('SECTOR BOSS NEUTRALIZED', e.x, 2.2, e.z, 'boss', time, this.rng.next());
            this.startDeathChoreography({
              entity: e.entity,
              x: e.x,
              z: e.z,
              rarity: 'boss',
              kind: e.kind,
              bossArchetype: deathArchetype,
            });
          } else if (e.elite) {
            this.trails.shock('elite', e.x, e.z, 2, time);
            this.worldText.spawn('ELITE DOWN', e.x, 2.0, e.z, 'event', time, this.rng.next());
            this.startDeathChoreography({
              entity: e.entity,
              x: e.x,
              z: e.z,
              rarity: 'rare',
              kind: e.kind,
            });
          }
          break;
        }
        case 'playerDeath':
          P.burst('paintKill', e.x, 1.0, e.z, 0, PAL.crimson, m * 1.5);
          this.trails.shock('elite', e.x, e.z, 2.5, time);
          break;
        case 'dodge':
          P.burst('dust', e.x, 0.15, e.z, e.angle + Math.PI, -1, m);
          P.burst('splash', e.x, 0.05, e.z, e.angle + Math.PI, -1, m);
          this.trails.shock('dodge', e.x, e.z, 1, time);
          break;
        case 'step':
          if (e.wet) P.burst('splash', e.x, 0.04, e.z, 0, -1, m * 0.5);
          break;
        case 'foam':
          P.burst('foam', e.x, 0.3, e.z, 0, -1, m);
          break;
        case 'propBreak': {
          const kind = e.kind.split('#')[0] ?? e.kind;
          const mat = PROP_FX_MATERIAL[kind] ?? 'wood';
          if (mat === 'metal') {
            P.burst('debrisMetal', e.x, 0.5, e.z, 0, -1, m);
            P.burst('sparks', e.x, 0.55, e.z, 0, -1, m * 0.7);
          } else if (mat === 'electronic') {
            P.burst('debrisGlass', e.x, 0.65, e.z, 0, -1, m);
            this.quarks.burst(e.x, 0.7, e.z, PAL.cyan, 10);
          } else {
            P.burst('debrisWood', e.x, 0.5, e.z, 0, -1, m);
            P.burst('dust', e.x, 0.3, e.z, 0, -1, m);
          }
          this.addPropScuff(e.x, e.z, mat);
          break;
        }
        case 'explosion':
          P.burst('fireball', e.x, 0.8, e.z, 0, -1, m);
          P.burst('sparks', e.x, 0.8, e.z, 0, PAL.amber, m * 1.5);
          P.burst('smoke', e.x, 0.8, e.z, 0, -1, m);
          this.trails.shock('explosion', e.x, e.z, e.radius, time);
          this.lights.flash('explosion', e.x, e.z, time);
          this.worldText.spawn('DETONATION', e.x, 1.9, e.z, 'event', time, this.rng.next(), '#FF8A1F');
          break;
        case 'static':
          P.burst('staticSparks', e.x, 1.0, e.z, 0, -1, m);
          this.trails.shock('static', e.x, e.z, e.radius, time);
          this.lights.flash('static', e.x, e.z, time);
          this.worldText.spawn('STATIC BURST', e.x, 1.85, e.z, 'event', time, this.rng.next(), '#18E0D0');
          break;
        case 'drop':
          P.burst('glint', e.x, 0.4, e.z, 0, e.tier > 0 ? -1 : PAL.amber, m * 0.6);
          if (e.tier >= 3) this.worldText.spawnLootDrop(e.tier, e.x, e.z, time, this.rng.next());
          break;
        case 'pickup':
          P.burst('glint', e.x, 0.3, e.z, 0, -1, m * 0.8);
          break;
        case 'exitOpen':
          this.trails.shock('exit', e.x, e.z, 1, time);
          this.worldText.spawn('EXIT PORTAL OPEN', e.x, 2.3, e.z, 'event', time, this.rng.next(), '#18E0D0');
          break;
        case 'phase':
          if (typeof e.x === 'number' && typeof e.z === 'number') {
            this.trails.shock('elite', e.x, e.z, 2.4, time);
            this.lights.flash('static', e.x, e.z, time);
            P.burst('staticSparks', e.x, 0.9, e.z, 0, PAL.cyan, m * 1.2);
          }
          break;
        case 'boss':
          if (e.action === 'phase' && typeof e.x === 'number' && typeof e.z === 'number') {
            this.trails.shock('elite', e.x, e.z, 2.6, time);
            this.lights.flash('static', e.x, e.z, time);
            P.burst('staticSparks', e.x, 1.0, e.z, 0, PAL.cyan, m * 1.3);
          }
          break;
        case 'hazard': {
          const hx = typeof e.x === 'number' ? e.x : 0;
          const hz = typeof e.z === 'number' ? e.z : 0;
          if (e.kind === 'vent_erupt') {
            P.burst('sparks', hx, 0.45, hz, 0, PAL.amber, m * 1.1);
            this.trails.shock('explosion', hx, hz, e.radius ?? 1.4, time);
          } else if (e.kind === 'ferro_surge') {
            P.burst('staticSparks', hx, 0.4, hz, 0, PAL.cyan, m * 0.75);
          } else if (e.kind === 'thermal_overheat' || e.kind === 'vent_telegraph') {
            P.burst('sparks', hx, 0.35, hz, 0, PAL.amber, m * 0.45);
          }
          break;
        }
        case 'enemy_ability': {
          const color = e.action === 'chain_arc' || e.action === 'lunge' ? PAL.cyan : PAL.amber;
          P.burst(e.action === 'chain_arc' ? 'staticSparks' : 'sparks', e.x, 0.75, e.z, 0, color, m * 0.85);
          if (e.action === 'armor_slam' || e.action === 'crucible') {
            this.trails.shock('slam', e.x, e.z, 2.0, time);
          }
          if (typeof e.tx === 'number' && typeof e.tz === 'number' && e.action === 'chain_arc') {
            this.lights.flash('static', e.tx, e.tz, time);
            P.burst('staticSparks', e.tx, 0.8, e.tz, 0, PAL.cyan, m * 0.7);
          }
          break;
        }
        case 'affix':
          if (typeof e.x === 'number' && typeof e.z === 'number') {
            const isStatic = e.affix === 'ferrofluid_surge' || e.affix === 'shielded';
            P.burst(
              isStatic ? 'staticSparks' : 'sparks',
              e.x,
              0.8,
              e.z,
              0,
              isStatic ? PAL.cyan : PAL.amber,
              m * 0.75,
            );
          }
          break;
        case 'level':
          this.clear();
          break;
        default:
          break;
      }
    }
    // Telegraphs of enemies that died or were staggered fade out early.
    this.look = look;
    this.telegraphs.forEachLive(this.cancelCheck, time);
  }

  update(sim: Sim, alpha: number, time: number, dt: number, cam: CameraBasis): void {
    if (this.disposed) return;
    this.time = time;
    this.spritesAdd.begin();
    this.spritesAlpha.begin();
    this.decalsAlpha.begin();
    this.decalsAdd.begin();
    this.updateDeathChoreographies(dt);
    this.auraMarks.update(sim, alpha, this.decalsAlpha);
    this.telegraphs.update(time, this.decalsAlpha, this.onStrike);
    this.updatePropScuffs(time);
    this.bossTelegraphs.update(time);
    this.sector2Telegraphs.update(time);
    this.phaseShiftRings.update(time);
    this.trails.update(time, this.decalsAdd);
    this.drops.update(sim, alpha, time, this.decalsAdd);
    this.projectiles.update(sim, alpha, time, cam, this.spritesAdd);
    this.particles.update(dt, cam, this.spritesAdd, this.spritesAlpha);
    this.quarks.update(Math.max(0, dt));
    this.lights.update(time);
    this.worldText.update(time);
    this.spritesAdd.end();
    this.spritesAlpha.end();
    this.decalsAlpha.end();
    this.decalsAdd.end();
  }

  private emitDeathBurst(x: number, y: number, z: number, color: number, count: number): void {
    if (count <= 0) return;
    this.deathBurstPayload.x = x;
    this.deathBurstPayload.y = y;
    this.deathBurstPayload.z = z;
    this.deathBurstPayload.color = color;
    this.deathBurstPayload.count = count;
    gameBus.emit('combat:burst', this.deathBurstPayload);
    this.deathCallbacks?.onBurst?.(x, y, z, color, count);
  }

  private updateDeathChoreographies(dt: number): void {
    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
    const m = this.countMul;
    const d = this.deathDecal;

    for (let i = 0; i < this.deathSlots.length; i++) {
      const slot = this.deathSlots[i];
      if (!slot?.active) continue;

      slot.elapsedS += safeDt;
      const frame =
        slot.rarity === 'boss'
          ? evaluateBossDeathChoreography(slot.bossArchetype, slot.elapsedS, this.reducedMotion, slot.frame)
          : evaluateRareDeathChoreography(slot.rareVariant, slot.elapsedS, this.reducedMotion, slot.frame);
      const isBoss = slot.rarity === 'boss';

      if (frame.phase !== slot.lastPhase && frame.foleyCue) {
        this.deathCallbacks?.onFoley?.(frame.foleyCue, slot.x, slot.z);
      }

      if (slot.lastPhase === null && !this.reducedMotion) {
        this.lights.flash('zap', slot.x, slot.z, this.time, 1.4);
        this.deathCallbacks?.onShake?.(isBoss ? 0.25 : 0.12);
      }

      if (
        !slot.overloadFired &&
        (frame.phase === 'overload' ||
          frame.phase === 'collapse' ||
          frame.phase === 'dissolve' ||
          frame.phase === 'done')
      ) {
        slot.overloadFired = true;
        this.particles.burst('sparks', slot.x, 1.15, slot.z, 0, frame.emissiveHex, (isBoss ? 1.2 : 0.7) * m);
        this.emitDeathBurst(slot.x, 1.15, slot.z, frame.emissiveHex, Math.round((isBoss ? 22 : 12) * m));
        if (!this.reducedMotion) {
          this.lights.flash('static', slot.x, slot.z, this.time, 1.4);
          this.deathCallbacks?.onShake?.(isBoss ? 0.35 : 0.18);
        }
      }

      if (
        !slot.collapseFired &&
        (frame.phase === 'collapse' || frame.phase === 'dissolve' || frame.phase === 'done')
      ) {
        slot.collapseFired = true;
        this.trails.shock(isBoss ? 'explosion' : 'elite', slot.x, slot.z, isBoss ? 2.4 : 1.35, this.time);
        this.particles.burst(
          'paintKill',
          slot.x,
          1.0,
          slot.z,
          0,
          frame.emissiveHex,
          (isBoss ? 1.6 : 0.9) * m,
        );
        this.particles.burst('sparks', slot.x, 1.1, slot.z, 0, frame.emissiveHex, (isBoss ? 1.5 : 0.85) * m);
        if (isBoss) {
          this.particles.burst('smoke', slot.x, 0.8, slot.z, 0, -1, 1.2 * m);
        }
        this.emitDeathBurst(slot.x, 1.0, slot.z, frame.emissiveHex, Math.round((isBoss ? 32 : 16) * m));
        if (!this.reducedMotion) {
          this.lights.flash(isBoss ? 'explosion' : 'static', slot.x, slot.z, this.time, 1.4);
          this.deathCallbacks?.onShake?.(isBoss ? 0.85 : 0.42);
        }
      }

      if (!slot.lootEjected && (frame.lootEjectNow || frame.phase === 'dissolve' || frame.phase === 'done')) {
        slot.lootEjected = true;
        this.particles.burst('glint', slot.x, 0.75, slot.z, 0, frame.emissiveHex, (isBoss ? 1.8 : 1.0) * m);
        this.deathCallbacks?.onLootEject?.(slot.x, slot.z, slot.rarity);
      }

      if (!slot.dissolveFired && (frame.phase === 'dissolve' || frame.phase === 'done')) {
        slot.dissolveFired = true;
        this.particles.burst('foam', slot.x, 0.35, slot.z, 0, frame.emissiveHex, (isBoss ? 1.4 : 0.8) * m);
      }

      slot.lastPhase = frame.phase;

      if (frame.phase === 'done') {
        slot.coreMesh.visible = false;
        slot.ringMesh.visible = false;
        slot.active = false;
        const completedEntity = slot.entity;
        const completedRarity = slot.rarity;
        slot.entity = -1;
        this.deathCallbacks?.onComplete?.(completedEntity, completedRarity);
        continue;
      }

      const bodyScale = isBoss ? 1.65 : 0.95;
      const coreAlpha = Math.min(0.92, frame.emissiveStrength * frame.ditherReveal);
      if (coreAlpha > 0.01) {
        slot.coreMesh.visible = true;
        slot.coreMesh.position.set(slot.x + frame.jitterX, 1.05 * frame.scaleY, slot.z + frame.jitterZ);
        slot.coreMesh.scale.set(bodyScale * frame.scaleX, bodyScale * frame.scaleY, bodyScale * frame.scaleZ);
        slot.coreMesh.rotation.set(
          frame.tiltRad * 0.5,
          slot.elapsedS * (this.reducedMotion ? 0.5 : 2.8),
          frame.tiltRad,
        );
        slot.coreMat.color.setHex(frame.emissiveHex);
        slot.coreMat.opacity = coreAlpha;
      } else {
        slot.coreMesh.visible = false;
      }

      const ringAlpha = Math.min(0.9, frame.emissiveStrength * 0.85);
      if (frame.shockwaveRadius > 0.05 && ringAlpha > 0.01) {
        slot.ringMesh.visible = true;
        slot.ringMesh.position.set(slot.x, 0.14, slot.z);
        slot.ringMesh.scale.setScalar(frame.shockwaveRadius);
        slot.ringMat.color.setHex(frame.emissiveHex);
        slot.ringMat.opacity = ringAlpha;
      } else {
        slot.ringMesh.visible = false;
      }

      if (frame.stainRadius > 0.05) {
        d.x = slot.x;
        d.y = 0.025;
        d.z = slot.z;
        d.angle = 0;
        d.sx = frame.stainRadius;
        d.sz = frame.stainRadius;
        d.shape = DECAL.disk;
        d.color.setHex(frame.emissiveHex).multiplyScalar(0.35);
        d.alpha = Math.min(0.65, 0.25 + 0.4 * frame.progress);
        d.fill = 1;
        d.arc = Math.PI * 2;
        d.flash = 0;
        d.sides = 0;
        d.inner = 0.1;
        d.seed = 0;
        d.gain = 1;
        d.stripes = 0;
        this.decalsAlpha.push(d);
      }

      if (frame.shockwaveRadius > 0.05 && frame.emissiveStrength > 0.02) {
        d.x = slot.x;
        d.y = 0.05;
        d.z = slot.z;
        d.angle = 0;
        d.sx = frame.shockwaveRadius;
        d.sz = frame.shockwaveRadius;
        d.shape = DECAL.ring;
        d.color.setHex(frame.emissiveHex);
        d.alpha = Math.min(0.95, frame.emissiveStrength);
        d.fill = 0.88;
        d.arc = Math.PI * 2;
        d.flash = 0;
        d.sides = 0;
        d.inner = 0.08;
        d.seed = 0;
        d.gain = 2.6;
        d.stripes = 0;
        this.decalsAdd.push(d);
      }
    }
  }

  private addPropScuff(x: number, z: number, mat: PropFxMaterial): void {
    const slot = this.propScuffs[this.propScuffCursor];
    this.propScuffCursor = (this.propScuffCursor + 1) % MAX_PROP_SCUFFS;
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.z = z;
    slot.angle = this.rng.next() * Math.PI * 2;
    slot.radius = 0.65 + this.rng.next() * 0.25;
    slot.color = mat === 'electronic' ? 0x13282a : mat === 'metal' ? 0x181a1e : 0x221d17;
    slot.t0 = this.time;
  }

  private updatePropScuffs(time: number): void {
    const d = this.scuffDecal;
    for (let i = 0; i < this.propScuffs.length; i++) {
      const s = this.propScuffs[i];
      if (!s?.active) continue;
      const age = time - s.t0;
      if (age >= PROP_SCUFF_LIFE_S || age < -0.5) {
        s.active = false;
        continue;
      }
      const fade = 1 - Math.max(0, age) / PROP_SCUFF_LIFE_S;
      d.x = s.x;
      d.y = 0.022;
      d.z = s.z;
      d.angle = s.angle;
      d.sx = s.radius;
      d.sz = s.radius * 0.85;
      d.shape = DECAL.disk;
      d.color.setHex(s.color);
      d.alpha = 0.34 * fade;
      d.fill = 1;
      d.arc = Math.PI * 2;
      d.flash = 0;
      d.sides = 0;
      d.inner = 0.1;
      d.seed = 0;
      d.gain = 1;
      d.stripes = 0;
      this.decalsAlpha.push(d);
    }
  }

  clear(): void {
    for (let i = 0; i < this.propScuffs.length; i++) {
      const s = this.propScuffs[i];
      if (s) s.active = false;
    }
    this.propScuffCursor = 0;
    for (let i = 0; i < this.deathSlots.length; i++) {
      const s = this.deathSlots[i];
      if (!s) continue;
      s.active = false;
      s.entity = -1;
      s.lastPhase = null;
      s.overloadFired = false;
      s.collapseFired = false;
      s.dissolveFired = false;
      s.lootEjected = false;
      s.coreMesh.visible = false;
      s.ringMesh.visible = false;
    }
    this.particles.clear();
    this.telegraphs.clear();
    this.bossTelegraphs.clear();
    this.sector2Telegraphs.clear();
    this.phaseShiftRings.sync(null);
    this.hadLiveSector1Telegraph = false;
    this.hadLiveSector2Telegraph = false;
    this.trails.clear();
    this.projectiles.clear();
    this.lights.clear();
    this.worldText.clear();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (let i = 0; i < this.deathSlots.length; i++) {
      const s = this.deathSlots[i];
      if (!s) continue;
      s.coreMesh.removeFromParent();
      s.ringMesh.removeFromParent();
      s.coreMat.dispose();
      s.ringMat.dispose();
    }
    this.deathSlots.length = 0;
    this.deathCoreGeo.dispose();
    this.deathRingGeo.dispose();
    this.deathGroup.removeFromParent();
    this.deathCallbacks = null;
    this.spritesAdd.dispose();
    this.spritesAlpha.dispose();
    this.decalsAlpha.dispose();
    this.decalsAdd.dispose();
    this.bossTelegraphs.dispose();
    this.sector2Telegraphs.dispose();
    this.phaseShiftRings.dispose();
    this.projectiles.dispose();
    this.drops.dispose();
    this.lights.dispose();
    this.worldText.dispose();
    this.quarks.dispose();
    this.group.removeFromParent();
  }
}
