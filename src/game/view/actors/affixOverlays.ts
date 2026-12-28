import * as THREE from 'three/webgpu';
import { ACT2_AFFIX_DEFS, isAct2PhaseWindowActive } from '../../../sim/enemies';
import { observeWorld } from '../../../sim/observations';
import type { Sim } from '../../../sim/world/sim';
import type { FrameInfo, ViewContext } from '../types';
import type { Actor } from './actorState';
import { bossCage, immuneGlow, SHELL_RADIUS } from './bossFigure';
import { ACT2_AFFIX_RIM_COLORS } from './enemyView';

export function createAffixOverlays(
  group: THREE.Group,
  ctx: ViewContext,
  actors: ReadonlyMap<number, Actor>,
) {
  // Pooled Sector 2 Affix Rims, Ferro-Shield Domes, and Phase-Shift Translucency Shells (<= 3 draw calls, 0 per-frame allocs).
  const ACT2_OVERLAY_CAP = 64;
  const act2RimGeo = new THREE.TorusGeometry(0.62, 0.055, 6, 20);
  act2RimGeo.rotateX(Math.PI / 2);
  const act2RimMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  act2RimMat.name = 'act2_affix_rim_mat';
  const act2AffixRimBatch = new THREE.InstancedMesh(act2RimGeo, act2RimMat, ACT2_OVERLAY_CAP);
  act2AffixRimBatch.name = 'act2_affix_rim_batch';
  act2AffixRimBatch.count = 0;
  act2AffixRimBatch.visible = false;
  act2AffixRimBatch.frustumCulled = false;
  act2AffixRimBatch.renderOrder = 3;
  const defaultAct2Color = new THREE.Color(0xffb347);
  for (let i = 0; i < ACT2_OVERLAY_CAP; i++) act2AffixRimBatch.setColorAt(i, defaultAct2Color);
  if (act2AffixRimBatch.instanceColor) act2AffixRimBatch.instanceColor.needsUpdate = true;

  const act2ShieldGeo = new THREE.SphereGeometry(SHELL_RADIUS, 12, 8);
  const act2ShieldMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    wireframe: true,
  });
  act2ShieldMat.name = 'act2_shield_dome_mat';
  const act2ShieldBatch = new THREE.InstancedMesh(act2ShieldGeo, act2ShieldMat, ACT2_OVERLAY_CAP);
  act2ShieldBatch.name = 'act2_shield_dome_batch';
  act2ShieldBatch.count = 0;
  act2ShieldBatch.visible = false;
  act2ShieldBatch.frustumCulled = false;
  act2ShieldBatch.renderOrder = 4;
  const defaultShieldColor = new THREE.Color(0x18e0d0);
  for (let i = 0; i < ACT2_OVERLAY_CAP; i++) act2ShieldBatch.setColorAt(i, defaultShieldColor);
  if (act2ShieldBatch.instanceColor) act2ShieldBatch.instanceColor.needsUpdate = true;

  const act2PhaseGeo = new THREE.CylinderGeometry(0.46, 0.54, 1.65, 12, 1, true);
  const act2PhaseMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  act2PhaseMat.name = 'act2_phase_shell_mat';
  const act2PhaseBatch = new THREE.InstancedMesh(act2PhaseGeo, act2PhaseMat, ACT2_OVERLAY_CAP);
  act2PhaseBatch.name = 'act2_phase_shell_batch';
  act2PhaseBatch.count = 0;
  act2PhaseBatch.visible = false;
  act2PhaseBatch.frustumCulled = false;
  act2PhaseBatch.renderOrder = 4;
  const defaultPhaseColor = new THREE.Color(0x7a3cff);
  for (let i = 0; i < ACT2_OVERLAY_CAP; i++) act2PhaseBatch.setColorAt(i, defaultPhaseColor);
  if (act2PhaseBatch.instanceColor) act2PhaseBatch.instanceColor.needsUpdate = true;

  group.add(act2AffixRimBatch, act2ShieldBatch, act2PhaseBatch);

  const act2TmpPos = new THREE.Vector3();
  const act2TmpQuat = new THREE.Quaternion();
  const act2TmpScale = new THREE.Vector3(1, 1, 1);
  const act2TmpMatrix = new THREE.Matrix4();
  const act2TmpColor = new THREE.Color();
  const mutatedBossMats = new Map<THREE.MeshStandardNodeMaterial, number>();

  function resetMutatedBossMats(): void {
    if (mutatedBossMats.size === 0) return;
    for (const [mat, orig] of mutatedBossMats) mat.emissiveIntensity = orig;
    mutatedBossMats.clear();
  }

  function syncAct2AffixOverlays(s: Sim, frame: FrameInfo): void {
    resetMutatedBossMats();
    const snapshot = observeWorld(s);

    const alpha = frame.alpha;
    const t = Number.isFinite(frame.time) ? frame.time : 0;

    let rimCount = 0;
    let shieldCount = 0;
    let phaseCount = 0;

    const enemies = snapshot.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const row = enemies[i];
      if (!row) continue;
      const ent = row.id;
      if (row.enemy.state === 'dead') continue;

      const x1 = row.position.x ?? 0;
      const z1 = row.position.z ?? 0;
      const x = (row.previous.x ?? x1) + (x1 - (row.previous.x ?? x1)) * alpha;
      const z = (row.previous.z ?? z1) + (z1 - (row.previous.z ?? z1)) * alpha;
      const radius = row.radius;
      const elite = !!row.enemy.elite;

      const live = row.live as
        | Partial<{
            shieldPool: number;
            phasedActive: boolean;
            phaseWindowActive: boolean;
            act2Affixes: readonly string[];
          }>
        | undefined;

      const invulnTicks = row.invulnerable;
      const isBossInvuln = invulnTicks > 0;

      if (isBossInvuln) {
        // A cage around the whole figure, however large it is drawn. The boss stays visible in it.
        const actor = actors.get(ent);
        if (shieldCount < ACT2_OVERLAY_CAP) {
          bossCage(act2TmpMatrix, x, z, actor?.height ?? 3, t, ctx.reduceFlashing === true);
          act2ShieldBatch.setMatrixAt(shieldCount, act2TmpMatrix);
          act2TmpColor.setHex(0x18e0d0);
          act2ShieldBatch.setColorAt(shieldCount, act2TmpColor);
          shieldCount++;
        }
        if (actor?.bossVisual) {
          const em = immuneGlow(t, ctx.reduceFlashing === true);
          for (let mIdx = 0; mIdx < actor.bossVisual.meshes.length; mIdx++) {
            const m = actor.bossVisual.meshes[mIdx];
            const mat = m?.material as THREE.MeshStandardNodeMaterial | undefined;
            if (mat && typeof mat.emissiveIntensity === 'number') {
              if (!mutatedBossMats.has(mat)) mutatedBossMats.set(mat, mat.emissiveIntensity);
              mat.emissiveIntensity = em;
            }
          }
        }
      }

      const affixes = live?.act2Affixes;
      if (!affixes || affixes.length === 0) continue;

      const primary = affixes[0];
      const rimHex =
        primary && primary in ACT2_AFFIX_RIM_COLORS
          ? ACT2_AFFIX_RIM_COLORS[primary as keyof typeof ACT2_AFFIX_RIM_COLORS]
          : 0xffb347;

      if (rimCount < ACT2_OVERLAY_CAP) {
        const ringScale = Math.max(0.85, (radius / 0.42) * (elite ? 1.15 : 1.0));
        act2TmpPos.set(x, 0.08, z);
        act2TmpQuat.identity();
        act2TmpScale.set(ringScale, 1, ringScale);
        act2TmpMatrix.compose(act2TmpPos, act2TmpQuat, act2TmpScale);
        act2AffixRimBatch.setMatrixAt(rimCount, act2TmpMatrix);
        act2TmpColor.setHex(rimHex);
        act2AffixRimBatch.setColorAt(rimCount, act2TmpColor);
        rimCount++;
      }

      let hasShielded = false;
      let hasPhased = false;
      for (let j = 0; j < affixes.length; j++) {
        if (affixes[j] === 'shielded') hasShielded = true;
        else if (affixes[j] === 'phased') hasPhased = true;
      }

      if (
        hasShielded &&
        (live?.shieldPool === undefined || live.shieldPool > 0) &&
        shieldCount < ACT2_OVERLAY_CAP
      ) {
        const sScale = Math.max(0.85, radius * 1.65);
        act2TmpPos.set(x, 0.95, z);
        act2TmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t * 1.1 + (ent & 0xfffff));
        act2TmpScale.set(sScale, sScale, sScale);
        act2TmpMatrix.compose(act2TmpPos, act2TmpQuat, act2TmpScale);
        act2ShieldBatch.setMatrixAt(shieldCount, act2TmpMatrix);
        act2TmpColor.setHex(ACT2_AFFIX_RIM_COLORS.shielded);
        act2ShieldBatch.setColorAt(shieldCount, act2TmpColor);
        shieldCount++;
      }

      if (hasPhased) {
        const windowActive =
          live?.phasedActive ??
          live?.phaseWindowActive ??
          isAct2PhaseWindowActive(ACT2_AFFIX_DEFS.phased, frame.tick);
        if (windowActive && phaseCount < ACT2_OVERLAY_CAP) {
          const pScale = Math.max(0.75, radius * 1.35);
          act2TmpPos.set(x, 0.9, z);
          act2TmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -t * 1.9 + (ent & 0xfffff));
          act2TmpScale.set(pScale, 1, pScale);
          act2TmpMatrix.compose(act2TmpPos, act2TmpQuat, act2TmpScale);
          act2PhaseBatch.setMatrixAt(phaseCount, act2TmpMatrix);
          act2TmpColor.setHex(ACT2_AFFIX_RIM_COLORS.phased);
          act2PhaseBatch.setColorAt(phaseCount, act2TmpColor);
          phaseCount++;
        }
      }
    }

    act2AffixRimBatch.count = rimCount;
    act2AffixRimBatch.visible = rimCount > 0;
    if (rimCount > 0) {
      act2AffixRimBatch.instanceMatrix.clearUpdateRanges();
      act2AffixRimBatch.instanceMatrix.addUpdateRange(0, rimCount * 16);
      act2AffixRimBatch.instanceMatrix.needsUpdate = true;
      if (act2AffixRimBatch.instanceColor) {
        act2AffixRimBatch.instanceColor.clearUpdateRanges();
        act2AffixRimBatch.instanceColor.addUpdateRange(0, rimCount * 3);
        act2AffixRimBatch.instanceColor.needsUpdate = true;
      }
    }

    act2ShieldBatch.count = shieldCount;
    act2ShieldBatch.visible = shieldCount > 0;
    if (shieldCount > 0) {
      act2ShieldBatch.instanceMatrix.clearUpdateRanges();
      act2ShieldBatch.instanceMatrix.addUpdateRange(0, shieldCount * 16);
      act2ShieldBatch.instanceMatrix.needsUpdate = true;
      if (act2ShieldBatch.instanceColor) {
        act2ShieldBatch.instanceColor.clearUpdateRanges();
        act2ShieldBatch.instanceColor.addUpdateRange(0, shieldCount * 3);
        act2ShieldBatch.instanceColor.needsUpdate = true;
      }
    }

    act2PhaseBatch.count = phaseCount;
    act2PhaseBatch.visible = phaseCount > 0;
    if (phaseCount > 0) {
      act2PhaseBatch.instanceMatrix.clearUpdateRanges();
      act2PhaseBatch.instanceMatrix.addUpdateRange(0, phaseCount * 16);
      act2PhaseBatch.instanceMatrix.needsUpdate = true;
      if (act2PhaseBatch.instanceColor) {
        act2PhaseBatch.instanceColor.clearUpdateRanges();
        act2PhaseBatch.instanceColor.addUpdateRange(0, phaseCount * 3);
        act2PhaseBatch.instanceColor.needsUpdate = true;
      }
    }
  }

  return {
    sync: syncAct2AffixOverlays,
    dispose() {
      resetMutatedBossMats();
      for (const batch of [act2AffixRimBatch, act2ShieldBatch, act2PhaseBatch]) batch.dispose();
      for (const geo of [act2RimGeo, act2ShieldGeo, act2PhaseGeo]) geo.dispose();
      for (const mat of [act2RimMat, act2ShieldMat, act2PhaseMat]) mat.dispose();
    },
  };
}
