/**
 * The combat effects layer: routes simulation events to particles, decals, trails and light
 * flashes, and draws projectiles and loot from the ECS. Everything is pooled and instanced:
 * two sprite batches, two decal batches, one beam mesh, up to five drop meshes, one canister mesh
 * and two or three point lights, whatever happens on screen.
 */
import * as THREE from 'three/webgpu';
import { gameBus } from '../../../engine/bus';
import { freezeStaticSubtree } from '../../../engine/freezeStatic';
import type { Quality } from '../../../engine/quality';
import type { BossAttackInstance, BossPatternId } from '../../../sim/enemies';
import { observeWorld } from '../../../sim/observations';
import type { SimEvent } from '../../../sim/world/events';
import type { Sim } from '../../../sim/world/sim';
import { AilmentFx } from './ailments';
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
import { type ActorLookup, calibrationCue, levelUpCue, passiveCue } from './combatCues';
import { attachComputeParticles, type WebGpuComputeParticles } from './computeParticles';
import { abilityCue, affixCue, hazardCue, relicCue } from './cues';
import type { BossDeathArchetype, DeathChoreographyFrame } from './deathChoreography';
import {
  type DeathChoreographyCallbacks,
  DeathPool,
  type FxDeathOptions,
  type StartDeathChoreographyOptions,
} from './deathPool';
import { DecalBatch, GROUND_MARKS } from './decals';
import { drawDecoys } from './decoys';
import { Drops } from './drops';
import { BLEED, CAPACITY, PAINT_COLOR, PAL, TELEGRAPH } from './fx-tuning';
import { HeroMarks } from './heroMarks';
import { FlashLights } from './lights';
import { isSector2BossDeathArchetype, LiveBossTelegraphs } from './liveBossTelegraphs';
import { Particles } from './particles';
import { Projectiles } from './projectiles';
import { PROP_FX_MATERIAL } from './propFxMaterial';
import type { QuarksFx } from './quarks';
import { SectorFx } from './sectors';
import { type CameraBasis, CosmeticRng } from './shared';
import { SpriteBatch } from './sprites';
import { SupportMarks } from './supportMarks';
import { Telegraphs } from './telegraphs';
import { FightTraces } from './traces/fightTraces';
import { Trails } from './trails';
import { wetStep } from './wetStep';
import { WorldTextLayer } from './worldText';

export {
  type DeathChoreographyCallbacks,
  type DeathRarity,
  type FxDeathOptions,
  rareDeathVariantForKind,
  type StartDeathChoreographyOptions,
} from './deathPool';
export type { ActorLookup };

export class Fx {
  readonly group = new THREE.Group();
  readonly spritesAdd: SpriteBatch;
  readonly spritesAlpha: SpriteBatch;
  readonly decalsAlpha: DecalBatch;
  readonly decalsAdd: DecalBatch;
  readonly particles: Particles;
  readonly telegraphs = new Telegraphs();
  private auraMarks = new AuraMarks();
  private readonly heroMarks = new HeroMarks();
  private readonly supportMarks = new SupportMarks();
  readonly bossTelegraphs: BossTelegraphRenderer;
  readonly sector2Telegraphs: Sector2BossTelegraphRenderer;
  readonly phaseShiftRings: PhaseShiftShockwaveRenderer;
  readonly trails = new Trails();
  readonly projectiles: Projectiles;
  readonly drops: Drops;
  readonly lights: FlashLights;
  readonly worldText: WorldTextLayer;
  private readonly burstPayload = { x: 0, y: 0, z: 0, color: 0, count: 10 };
  readonly quarks: QuarksFx;
  readonly sectors: SectorFx;
  private readonly ailments: AilmentFx;
  readonly rng = new CosmeticRng(7);
  private countMul: number;
  private time = 0;
  /** Paint colour of the latest splat per position this frame (hit droplets match the floor). */
  private splatPaint = -1;
  private look: ActorLookup | null = null;

  private readonly deaths: DeathPool;
  readonly traces: FightTraces;
  private readonly liveBoss: LiveBossTelegraphs;
  private computeParticles: WebGpuComputeParticles | null = null;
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
    const reduced = quality.tier === 'low' || quality.tier === 'minimal';
    this.countMul = reduced ? 0.6 : quality.tier === 'mid' ? 1 : 1.3;
    this.spritesAdd = new SpriteBatch(cap.sprites, true, 'add');
    this.spritesAlpha = new SpriteBatch(Math.round(cap.sprites * 0.6), false, 'alpha');
    this.decalsAlpha = new DecalBatch(GROUND_MARKS, false, 'alpha', TELEGRAPH.color, TELEGRAPH.stripe);
    this.decalsAdd = new DecalBatch(cap.decals, true, 'add');
    this.traces = new FightTraces(quality.tier);
    this.sectors = new SectorFx(this.decalsAlpha, reduced);
    this.particles = new Particles(cap.particles, this.rng);
    this.bossTelegraphs = createBossTelegraphRenderer(bossTelegraphOptions);
    const res = { resolution: bossTelegraphOptions?.resolution };
    this.sector2Telegraphs = createSector2BossTelegraphRenderer(res);
    this.phaseShiftRings = createPhaseShiftShockwaveRenderer(res);
    this.liveBoss = new LiveBossTelegraphs(this.bossTelegraphs, this.sector2Telegraphs, this.phaseShiftRings);
    this.projectiles = new Projectiles(propMaterial);
    this.drops = new Drops(tintedMaterial, 128, cap.beams);
    this.lights = new FlashLights(cap.lights);
    this.worldText = new WorldTextLayer(reduced ? 18 : 36);
    const burst = this.burstPayload;
    this.quarks = {
      burst(x, y, z, color, count = 10) {
        gameBus.emit('combat:burst', Object.assign(burst, { x, y, z, color, count }));
      },
      update() {},
      dispose() {},
    };
    this.ailments = new AilmentFx(this.trails, this.particles, this.lights, this.worldText);

    this.deaths = new DeathPool(deathOptions);
    const staticParts = [
      this.decalsAlpha.mesh,
      this.decalsAdd.mesh,
      this.spritesAlpha.mesh,
      this.spritesAdd.mesh,
      this.projectiles.canisters,
      this.drops.group,
      this.lights.group,
      this.worldText.group,
      this.sectors.group,
    ];
    this.group.add(
      ...staticParts,
      this.bossTelegraphs.group,
      this.sector2Telegraphs.group,
      this.phaseShiftRings.group,
      this.deaths.group,
    );
    for (const o of [this.group, this.deaths.group]) o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false;
    for (const sub of staticParts) freezeStaticSubtree(sub);
  }

  get activeDeathCount() {
    return this.deaths.activeDeathCount;
  }
  attachComputeRenderer(renderer: THREE.WebGPURenderer | null | undefined): boolean {
    this.computeParticles = attachComputeParticles(this.group, this.computeParticles, renderer);
    return this.computeParticles !== null;
  }
  /** *Reduce flashing* also calms the death sequences and attack marks and switches the flash lights off. */
  setReducedMotion(on: boolean, reduceFlashing = false): void {
    this.deaths.reducedMotion = on || reduceFlashing;
    this.telegraphs.calm = this.liveBoss.calm = this.deaths.reducedMotion;
    this.decalsAlpha.still.value = this.deaths.reducedMotion ? 1 : 0;
    this.lights.enabled = !reduceFlashing;
    this.sectors.calm = this.supportMarks.calm = this.deaths.reducedMotion;
  }

  setBossArchetype(archetype: BossDeathArchetype): void {
    this.deaths.bossArchetype = archetype;
  }
  setDeathCallbacks(callbacks: DeathChoreographyCallbacks | null): void {
    this.deaths.setDeathCallbacks(callbacks);
  }
  startDeathChoreography(opts: StartDeathChoreographyOptions): boolean {
    return !this.disposed && this.deaths.startDeathChoreography(opts);
  }
  getDeathFrame(entity: number): Readonly<DeathChoreographyFrame> | null {
    return this.deaths.getDeathFrame(entity);
  }
  forEachActiveDeath(cb: (entity: number, frame: Readonly<DeathChoreographyFrame>) => void): void {
    this.deaths.forEachActiveDeath(cb);
  }
  setWorldTextEnabled(on: boolean): void {
    this.worldText.setEnabled(on);
  }
  triggerBossTelegraph(pattern: BossPatternId, opts?: BossTelegraphActivateOptions): void {
    this.bossTelegraphs.activate(pattern, opts);
  }
  syncBossTelegraph(attack: BossAttackInstance | null, progress?: number): void {
    this.bossTelegraphs.syncAttack(attack, progress);
  }
  resize(width: number, height: number): void {
    this.bossTelegraphs.resize(width, height);
    this.sector2Telegraphs.resize(width, height);
    this.phaseShiftRings.resize(width, height);
  }
  /** A foot of the drawn hero came down. */
  footDown(sim: Sim, x: number, z: number): void {
    wetStep(this.particles, sim, x, z, this.countMul);
  }
  syncLiveBossState(sim: Sim, time: number): void {
    if (this.disposed) return;
    this.time = time;
    this.liveBoss.sync(observeWorld(sim));
  }

  /** Turns this frame's events into effects. `time` is FrameInfo.time. */
  onEvents(events: readonly SimEvent[], time: number, look: ActorLookup, prefix = ''): void {
    const P = this.particles;
    const m = this.countMul;
    const calm = this.deaths.reducedMotion;
    this.time = time;
    this.splatPaint = -1;
    for (const e of events) {
      this.traces.on(e, look.player);
      switch (e.type) {
        case 'telegraph':
          this.telegraphs.add(e, time);
          break;
        case 'swing':
          this.trails.swing(e.x, e.z, e.angle, e.arc, e.range, e.weapon, time);
          this.heroMarks.onSwing(e, this.trails, time, this.deaths.reducedMotion);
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
          if (!e.kill && e.streak > 0) P.burst('paint', e.x, 0.9, e.z, e.angle, this.splatPaint, m * 0.8);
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
            this.worldText.hit(`${prefix}-${amt}`, e.x, 1.85, e.z, 'hurt', time, this.rng.next());
          } else if (e.crit) {
            this.worldText.hit(`${prefix}CRIT ${amt}!`, e.x, 1.75, e.z, 'crit', time, this.rng.next());
          } else {
            this.worldText.hit(`${prefix}${amt}`, e.x, 1.55, e.z, 'hit', time, this.rng.next());
          }
          if (!e.player && e.killed && kind === 'understudy') {
            this.startDeathChoreography({
              entity: e.target,
              x: e.x,
              z: e.z,
              rarity: 'boss',
              kind,
              bossArchetype: this.deaths.bossArchetype,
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
          if (e.kind === 'understudy' || e.elite) this.trails.shock('elite', e.x, e.z, 2, time);
          if (e.kind === 'understudy') {
            const deathArchetype: BossDeathArchetype = isSector2BossDeathArchetype(e.archetype)
              ? 'cobalt_leviathan'
              : this.deaths.bossArchetype;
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
            this.worldText.spawn('ELITE DOWN', e.x, 2.0, e.z, 'event', time, this.rng.next());
            this.startDeathChoreography({ entity: e.entity, x: e.x, z: e.z, rarity: 'rare', kind: e.kind });
          }
          break;
        }
        case 'playerDeath':
          P.burst('paintKill', e.x, 1.0, e.z, 0, PAL.crimson, m * 1.5);
          this.trails.shock('threat', e.x, e.z, 2.5, time);
          break;
        case 'dodge':
          P.burst('dust', e.x, 0.15, e.z, e.angle + Math.PI, -1, m);
          P.burst('splash', e.x, 0.05, e.z, e.angle + Math.PI, -1, m);
          this.trails.shock('dodge', e.x, e.z, 1, time);
          break;
        case 'foam':
          P.burst('foam', e.x, 0.3, e.z, 0, -1, m);
          break;
        case 'propBreak': {
          const kind = e.kind.split('#')[0] ?? e.kind;
          const mat = PROP_FX_MATERIAL[kind] ?? 'metal';
          if (mat === 'metal') {
            P.burst('debrisMetal', e.x, 0.5, e.z, 0, -1, m);
            P.burst('sparks', e.x, 0.55, e.z, 0, -1, m * 0.7);
          } else if (mat === 'electronic') {
            P.burst('debrisGlass', e.x, 0.65, e.z, 0, -1, m);
            this.quarks.burst(e.x, 0.7, e.z, 0xffe2b0, 10);
          }
          P.burst('landDust', e.x, 0.1, e.z, 0, -1, m);
          this.traces.scuffs.add(e.x, e.z, mat, this.rng, this.time);
          break;
        }
        case 'explosion':
          P.burst('fireball', e.x, 0.8, e.z, 0, -1, m);
          P.burst('sparks', e.x, 0.8, e.z, 0, PAL.amber, m * 1.5);
          this.computeParticles?.burst(e.x, 0.8, e.z, Math.round(24 * m));
          P.burst('smoke', e.x, 0.8, e.z, 0, -1, m);
          this.trails.shock('explosion', e.x, e.z, e.radius, time);
          this.lights.flash('explosion', e.x, e.z, time);
          break;
        case 'static':
          P.burst('staticSparks', e.x, 1.0, e.z, 0, -1, m);
          this.trails.shock('static', e.x, e.z, e.radius, time);
          this.lights.flash('static', e.x, e.z, time);
          this.worldText.spawn('STATIC BURST', e.x, 1.85, e.z, 'event', time, this.rng.next(), '#18E0D0');
          break;
        case 'relic':
          relicCue(e, this.trails, P, m, time, this.deaths.reducedMotion);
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
            this.trails.shock('threat', e.x, e.z, 2.4, time);
            this.lights.flash('static', e.x, e.z, time);
            P.burst('staticSparks', e.x, 0.9, e.z, 0, PAL.cyan, m * 1.2);
          }
          break;
        case 'boss':
          if (e.action === 'phase' && typeof e.x === 'number' && typeof e.z === 'number') {
            this.trails.shock('threat', e.x, e.z, 2.6, time);
            this.lights.flash('static', e.x, e.z, time);
            P.burst('staticSparks', e.x, 1.0, e.z, 0, PAL.cyan, m * 1.3);
          }
          break;
        case 'hazard':
          hazardCue(e, this.trails, P, m, time);
          break;
        case 'enemy_ability':
          abilityCue(e, this.trails, P, this.lights, m, time);
          break;
        case 'ailmentCombo':
        case 'slagCloudTick':
        case 'enemyAilmentApply':
          this.ailments.on(e, m, time, this.deaths.reducedMotion);
          break;
        case 'affix':
          affixCue(e, P, m);
          break;
        case 'heroEffect':
          this.heroMarks.on(e, this.trails, P, this.lights, m, time, this.deaths.reducedMotion);
          break;
        case 'levelUp':
          levelUpCue(look.player, this.trails, P, m, time, this.deaths.reducedMotion);
          break;
        case 'vendor':
          calibrationCue(e, look.stations, this.trails, P, m, time, this.deaths.reducedMotion);
          break;
        case 'passiveProc':
        case 'preciseDodge':
          passiveCue('phase' in e ? e.phase : e.type, look.player, this.trails, time, calm);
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
    this.telegraphs.update(time, this.decalsAlpha, this.onStrike);
    this.auraMarks.update(sim, alpha, this.decalsAlpha);
    this.deaths.update(dt, time, this.countMul, this);
    this.sectors.update(sim, alpha, time);
    this.ailments.update(sim, alpha, time, this.decalsAlpha);
    this.heroMarks.update(sim, alpha, time, this.decalsAlpha, this.decalsAdd, this.deaths.reducedMotion);
    this.supportMarks.update(sim, alpha, time, this.decalsAlpha);
    this.traces.update(sim, time, this.decalsAlpha);
    this.liveBoss.update(time);
    this.trails.update(time, this.decalsAdd);
    this.drops.update(sim, alpha, time, this.decalsAdd);
    drawDecoys(observeWorld(sim).decoys, cam, this.spritesAdd);
    this.projectiles.update(sim, alpha, time, cam, this.spritesAdd);
    this.particles.update(dt, cam, this.spritesAdd, this.spritesAlpha);
    this.computeParticles?.update(dt, this.deaths.reducedMotion);
    this.lights.update(time);
    this.worldText.update(time, sim);
    this.spritesAdd.end();
    this.spritesAlpha.end();
    this.decalsAlpha.end();
    this.decalsAdd.end();
  }

  clear(): void {
    this.ailments.clear();
    this.heroMarks.clear();
    this.traces.clear();
    this.deaths.clear();
    this.particles.clear();
    this.telegraphs.clear();
    this.liveBoss.clear();
    this.trails.clear();
    this.projectiles.clear();
    this.lights.clear();
    this.worldText.clear();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.deaths.dispose();
    this.computeParticles?.dispose();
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
    this.sectors.dispose();
    this.group.removeFromParent();
  }
}
