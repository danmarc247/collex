import * as THREE from 'three/webgpu';
import { Fx } from '../fx';
import { CameraBasis } from '../fx/shared';
import { inked } from '../ink/hatch';
import { setInkTier } from '../ink/look';
import type { ViewContext } from '../types';
import { WallOutlines } from '../wallVisibility/outlines';
import { type Actor, ENEMY_WEAPON_KEY, rigKey } from './actorState';
import { createAffixOverlays } from './affixOverlays';
import { uncannyHand } from './arsenal/impossible/hand';
import { setArsenalTier } from './arsenal/maps';
import { createArsenalMaterial, createDropMaterial, createEnemyArsenalMaterial } from './arsenal/material';
import { RigPool } from './character';
import { CloakView } from './cloak';
import { Drones } from './drones';
import { addChassisBatches } from './enemyMesh';
import { FigureBatches } from './figureBatches';
import { createInspectorGear } from './inspectorGear';
import { EnemyKits } from './kits';
import { Labels } from './labels';
import { createOrnamentLibrary, FlyingMarks } from './ornaments';
import { createPlayerGlowRig } from './playerGlow';
import type { RigTemplate } from './rig';
import { createSupportGear } from './supportGear';
import { ENEMY_MESH } from './tuning';
import { acquireSharedWeaponCache } from './weaponMounts';
import { WeaponLibrary } from './weapons';

export function actorResources(ctx: ViewContext) {
  const FIGURE_CAP = 256;
  const group = new THREE.Group();
  group.name = 'actors';
  ctx.scene.add(group);
  setArsenalTier(ctx.quality.tier);
  acquireSharedWeaponCache();
  setInkTier(ctx.quality.tier);

  const thrown = createEnemyArsenalMaterial();
  const tinted: THREE.Material[] = [];
  const fx = new Fx(
    ctx.quality,
    thrown,
    (t) => {
      const m = createDropMaterial(t);
      tinted.push(m);
      return m;
    },
    undefined,
    {
      reducedMotion: ctx.reducedMotion,
      callbacks: {
        onComplete(entity) {
          const a = actors.get(entity);
          if (a?.corpse) {
            a.deathFinished = true;
            a.deathFlash = 0;
            a.rig.mesh.userData.dissolve = 1;
            a.rig.mesh.userData.flash = 0;
            if (a.ornament) a.ornament.visible = false;
            if (a.bossVisual || a.sciFiChassis) a.rig.root.visible = false;
          }
        },
      },
    },
  );
  fx.drops.loot = ctx.loot;
  group.add(fx.group);
  const cloaks = new CloakView();
  const compact = ctx.quality.tier === 'low' || ctx.quality.tier === 'minimal';
  const drones = new Drones(96, cloaks, compact);
  group.add(drones.mesh);

  const actors = new Map<number, Actor>();
  const overlays = createAffixOverlays(group, ctx, actors);
  const playerGlowRig = createPlayerGlowRig(group);
  // Keep light.visible = true permanently to avoid TSL light-count shader recompiles; dim via intensity.
  playerGlowRig.light.intensity = 0;
  const labels = new Labels();
  const labelSize = new THREE.Vector2();
  const pool = new RigPool();
  const carried = createEnemyArsenalMaterial();
  inked(carried);
  const arsenal = createArsenalMaterial();
  inked(arsenal);
  const weapons = new WeaponLibrary(carried, arsenal);
  const uncanny = uncannyHand(ctx, group);
  fx.drops.own = uncanny.floor;
  const batches = new FigureBatches();
  group.add(batches.group);
  const chassis = addChassisBatches(batches, FIGURE_CAP, compact);
  for (const key of Object.values(ENEMY_WEAPON_KEY)) {
    const geometry = weapons.geometry(key);
    if (!geometry) continue;
    batches.add({
      key: `weapon_${key}`,
      geometry,
      material: carried,
      capacity: FIGURE_CAP,
      castShadow: true,
    });
  }
  const ornaments = createOrnamentLibrary(batches, FIGURE_CAP);
  drones.marks = new FlyingMarks(batches);
  const supportGear = createSupportGear(batches, thrown, FIGURE_CAP);
  const inspectorGear = createInspectorGear(batches);
  const outlines = new WallOutlines(group, {
    batches,
    compactOutlines: compact,
    droneGeometry: drones.mesh.geometry,
    markers: fx.decalsAlpha,
    bossLines: fx.bossTelegraphs.lines,
  });
  const kits = new EnemyKits(
    batches,
    FIGURE_CAP,
    (clips) => {
      // The hounds: the only figures that keep the short skeleton for good.
      const runner = rigKey(ENEMY_MESH.runner, false);
      merged.get(runner)?.addClips?.(clips);
      for (const rig of pool.waiting(runner)) rig.bindClips(clips.map((c) => c.name));
    },
    compact,
  );
  drones.kits = kits;
  const cam = new CameraBasis();
  const merged = new Map<string, RigTemplate>();

  return {
    group,
    thrown,
    tinted,
    fx,
    cloaks,
    compact,
    drones,
    actors,
    overlays,
    playerGlowRig,
    labels,
    labelSize,
    pool,
    carried,
    arsenal,
    weapons,
    uncanny,
    batches,
    chassis,
    ornaments,
    supportGear,
    inspectorGear,
    outlines,
    kits,
    cam,
    merged,
  };
}
