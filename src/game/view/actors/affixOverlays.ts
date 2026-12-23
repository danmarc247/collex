import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { ACT2_AFFIX_DEFS, isAct2PhaseWindowActive } from '../../../sim/enemies/act2FoundryRoster';
import type { EnemyKind } from '../../../sim/level';
import type { Sim } from '../../../sim/sim';
import { getBossInvulnTicks } from '../../../sim/systems/bossChoreography';
import { getEnemyLiveState } from '../../../sim/systems/combat';
import { Body, Enemy, Position, PrevPosition } from '../../../sim/traits';
import { eid, storeOf } from '../fx/shared';
import type { FrameInfo, ViewContext } from '../types';
import type { Actor } from './actorState';
import { bossCage, SHELL_RADIUS } from './bossFigure';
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

  function syncAct2AffixOverlays(s: Sim, frame: FrameInfo): void {
    const w = s.world;
    const pos = storeOf(w, Position);
    const prev = storeOf(w, PrevPosition);
    const en = storeOf(w, Enemy);
    const body = storeOf(w, Body);
    const metaMap = s.sector2EntityMeta;
    const alpha = frame.alpha;
    const t = Number.isFinite(frame.time) ? frame.time : 0;

    let rimCount = 0;
    let shieldCount = 0;
    let phaseCount = 0;

    const enemies = w.query(Enemy, Position);
    for (let i = 0; i < enemies.length; i++) {
      const ent = enemies[i] as unknown as number;
      const id = eid(ent);
      const kind = (en.kind[id] ?? 'standin') as EnemyKind;
      if (en.state[id] === 'dead') continue;

      const x1 = pos.x[id] ?? 0;
      const z1 = pos.z[id] ?? 0;
      const x = (prev.x[id] ?? x1) + (x1 - (prev.x[id] ?? x1)) * alpha;
      const z = (prev.z[id] ?? z1) + (z1 - (prev.z[id] ?? z1)) * alpha;
      const radius = body.radius[id] ?? 0.45;
      const elite = !!en.elite[id];

      const meta = metaMap?.[ent];
      const live = getEnemyLiveState(w, enemies[i] as Entity) as
        | Partial<{
            shieldPool: number;
            phasedActive: boolean;
            phaseWindowActive: boolean;
            act2Affixes: readonly string[];
          }>
        | undefined;

      const invulnTicks = kind === 'understudy' ? getBossInvulnTicks(w, enemies[i] as Entity) : 0;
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
        if (actor) {
          actor.rig.mesh.userData.flash = Math.max(
            Number(actor.rig.mesh.userData.flash ?? 0),
            0.45 + 0.35 * Math.sin(t * 28),
          );
          if (actor.bossVisual) {
            const em = ctx.reduceFlashing ? 1.5 : 1.15 + 0.65 * Math.sin(t * 24);
            for (let mIdx = 0; mIdx < actor.bossVisual.meshes.length; mIdx++) {
              const m = actor.bossVisual.meshes[mIdx];
              const mat = m?.material as THREE.MeshStandardNodeMaterial | undefined;
              if (mat && typeof mat.emissiveIntensity === 'number') {
                mat.emissiveIntensity = em;
              }
            }
          }
        }
      } else if (kind === 'understudy') {
        const actor = actors.get(ent);
        if (actor?.bossVisual) {
          for (let mIdx = 0; mIdx < actor.bossVisual.meshes.length; mIdx++) {
            const m = actor.bossVisual.meshes[mIdx];
            const mat = m?.material as THREE.MeshStandardNodeMaterial | undefined;
            if (mat && typeof mat.emissiveIntensity === 'number' && mat.emissiveIntensity !== 1) {
              mat.emissiveIntensity = 1;
            }
          }
        }
      }

      const affixes = meta?.act2Affixes ?? live?.act2Affixes;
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
        act2TmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t * 1.1 + id);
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
          act2TmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -t * 1.9 + id);
          act2TmpScale.set(pScale, 1, pScale);
          act2TmpMatrix.compose(act2TmpPos, act2TmpQuat, act2TmpScale);
          act2PhaseBatch.setMatrixAt(phaseCount, act2TmpMatrix);
          act2TmpColor.setHex(ACT2_AFFIX_RIM_COLORS.phased);
          act2PhaseBatch.setColorAt(phaseCount, act2TmpColor);
          phaseCount++;

          const actor = actors.get(ent);
          if (actor) {
            actor.rig.mesh.userData.flash = Math.max(
              Number(actor.rig.mesh.userData.flash ?? 0),
              0.28 + 0.16 * Math.sin(t * 18),
            );
          }
        }
      }
    }

    act2AffixRimBatch.count = rimCount;
    act2AffixRimBatch.visible = rimCount > 0;
    if (rimCount > 0) {
      act2AffixRimBatch.instanceMatrix.needsUpdate = true;
      if (act2AffixRimBatch.instanceColor) act2AffixRimBatch.instanceColor.needsUpdate = true;
    }

    act2ShieldBatch.count = shieldCount;
    act2ShieldBatch.visible = shieldCount > 0;
    if (shieldCount > 0) {
      act2ShieldBatch.instanceMatrix.needsUpdate = true;
      if (act2ShieldBatch.instanceColor) act2ShieldBatch.instanceColor.needsUpdate = true;
    }

    act2PhaseBatch.count = phaseCount;
    act2PhaseBatch.visible = phaseCount > 0;
    if (phaseCount > 0) {
      act2PhaseBatch.instanceMatrix.needsUpdate = true;
      if (act2PhaseBatch.instanceColor) act2PhaseBatch.instanceColor.needsUpdate = true;
    }
  }

  return {
    sync: syncAct2AffixOverlays,
    dispose() {
      for (const batch of [act2AffixRimBatch, act2ShieldBatch, act2PhaseBatch]) batch.dispose();
      for (const geo of [act2RimGeo, act2ShieldGeo, act2PhaseGeo]) geo.dispose();
      for (const mat of [act2RimMat, act2ShieldMat, act2PhaseMat]) mat.dispose();
    },
  };
}
