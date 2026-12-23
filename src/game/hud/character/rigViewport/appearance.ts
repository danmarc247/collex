/** What the character's state changes on the figure: weapon, armor accents and the ailment glow. */

import type * as THREE from 'three/webgpu';
import type { TierName } from '../../../../engine/quality';
import { MAX_CALIBRATION, TIER_COLORS, type WeaponClass } from '../../../../sim/items';
import { AILMENT_IDS, type AilmentsSnapshot } from '../../../../sim/systems/ailments';
import type { PlayerAnim } from '../../../../sim/traits';
import {
  computePlayerGlowState,
  type PlayerGlowRig,
  type PlayerGlowState,
} from '../../../view/actors/playerGlow';
import { readEquippedWeaponClass, type WeaponMountRig } from '../../../view/actors/weaponMounts';
import type { CoutureRigParts } from './model';
import { clamp } from './numbers';
import type { RigOrbitState } from './orbit';
import { ARMOR_PREVIEW_SLOTS, RIG_PREVIEW_MAX_EMISSIVE } from './palette.data';
import type { RigViewportSyncState } from './types';

const ORIGIN_POS = { x: 0, y: 0, z: 0 } as const;

function resolveWeaponClass(state: RigViewportSyncState): WeaponClass | null {
  if (state.weaponClass !== undefined) {
    return readEquippedWeaponClass(state.weaponClass);
  }
  if (state.equipped && 'weapon' in state.equipped) {
    return readEquippedWeaponClass(state.equipped.weapon);
  }
  if (state.character?.hasWeapon) {
    return readEquippedWeaponClass(state.character.weaponClass);
  }
  return null;
}

function resolveHpRatio(state: RigViewportSyncState): number {
  if (typeof state.hpRatio === 'number' && Number.isFinite(state.hpRatio)) {
    return clamp(state.hpRatio, 0, 1);
  }
  if (
    typeof state.hp === 'number' &&
    typeof state.hpMax === 'number' &&
    Number.isFinite(state.hp) &&
    Number.isFinite(state.hpMax) &&
    state.hpMax > 0
  ) {
    return clamp(state.hp / state.hpMax, 0, 1);
  }
  return 1;
}

interface AppearanceParts {
  readonly couture: CoutureRigParts;
  readonly weaponRig: WeaponMountRig;
  readonly glowRig: PlayerGlowRig;
  readonly rimLight: THREE.DirectionalLight;
  readonly orbit: RigOrbitState;
}

export function createRigAppearance(parts: AppearanceParts, initialReducedMotion: boolean) {
  const { couture, weaponRig, glowRig, rimLight, orbit } = parts;

  // Mutable snapshot state (copied by value into scalars to remain read-only and allocation-free per tick)
  const stacks = new Map<string, number>();
  const armor = ARMOR_PREVIEW_SLOTS.map((slot) => ({ slot, tier: 0, calibration: 0 }));
  let latestAilments: AilmentsSnapshot | null = null;
  let latestHpRatio = 1;
  let latestPlayerState: PlayerAnim | string = 'idle';
  let latestStaticDebt = 0;
  let latestQualityTier: TierName | undefined;
  let latestReducedMotion = initialReducedMotion;
  let maxCalibration = 0;
  let equippedSlotsCount = 0;
  let lastGlowState: PlayerGlowState = computePlayerGlowState({
    hpRatio: 1,
    time: 0,
    reducedMotion: initialReducedMotion,
  });

  const applyGlowAtTime = (timeSec: number): void => {
    lastGlowState = computePlayerGlowState({
      ailments: latestAilments,
      hpRatio: latestHpRatio,
      time: timeSec,
      playerState: latestPlayerState,
      staticDebt: latestStaticDebt,
      qualityTier: latestQualityTier,
      reducedMotion: latestReducedMotion,
    });
    glowRig.sync(ORIGIN_POS, lastGlowState, couture.rigGroup);

    const calibrationBoost = (maxCalibration / MAX_CALIBRATION) * 0.22;
    const clampedEmissive = clamp(
      lastGlowState.emissiveStrength + calibrationBoost,
      0,
      RIG_PREVIEW_MAX_EMISSIVE,
    );
    couture.accentGlowMat.color.setHex(lastGlowState.emissiveHex);
    couture.accentGlowMat.emissive.setHex(lastGlowState.emissiveHex);
    couture.accentGlowMat.emissiveIntensity = clampedEmissive;
    couture.visorMat.emissive.setHex(lastGlowState.emissiveHex);
    couture.visorMat.emissiveIntensity = clamp(clampedEmissive * 0.35, 0.08, 0.35);
    rimLight.color.setHex(lastGlowState.lightHex);
  };

  function sync(state: RigViewportSyncState): boolean {
    // 1. Live weapon silhouette swap (O(1), zero allocations)
    const nextWeapon = resolveWeaponClass(state);
    let changed = nextWeapon !== weaponRig.currentWeapon();
    if (changed) weaponRig.syncWeapon(nextWeapon);

    // 2. Read-only armor slot accents & calibration glow
    const eq = state.equipped;
    let peakCal = 0;
    let eqCount = 0;

    if (eq?.weapon) {
      eqCount += 1;
      if (eq.weapon.calibration > peakCal) peakCal = eq.weapon.calibration;
    }

    for (const cached of armor) {
      const slot = cached.slot;
      const item = eq?.[slot] ?? null;
      if (item) {
        eqCount += 1;
        if (item.calibration > peakCal) peakCal = item.calibration;
      }
      const tier = item?.tier ?? 0;
      const calibration = item?.calibration ?? 0;
      const mesh = couture.slotMeshes[slot];
      if (cached.tier === tier && cached.calibration === calibration && mesh.visible === !!item) continue;
      cached.tier = tier;
      cached.calibration = calibration;
      changed = true;
      const mat = couture.slotMaterials[slot];
      if (item) {
        mesh.visible = true;
        const tierHex = TIER_COLORS[item.tier] ?? TIER_COLORS[1];
        const calRatio = clamp(item.calibration / MAX_CALIBRATION, 0, 1);
        mat.color.setHex(tierHex);
        mat.emissive.setHex(tierHex);
        mat.emissiveIntensity = clamp(0.12 + calRatio * 0.45, 0, 0.7);
      } else {
        mesh.visible = false;
      }
    }

    const nextCalibration = clamp(peakCal, 0, MAX_CALIBRATION);
    if (maxCalibration !== nextCalibration) changed = true;
    maxCalibration = nextCalibration;
    equippedSlotsCount = eqCount;

    // 3. Read-only ailment & HP telemetry
    latestAilments = state.ailments ?? null;
    for (const id of AILMENT_IDS) {
      const ailment = latestAilments?.[id];
      const count = ailment?.active ? ailment.stacks : 0;
      if (stacks.get(id) !== count) {
        stacks.set(id, count);
        changed = true;
      }
    }
    const hp = resolveHpRatio(state);
    const anim = state.playerState ?? 'idle';
    const debt = Number.isFinite(state.staticDebt) ? (state.staticDebt as number) : 0;
    const reduced = state.reducedMotion ?? latestReducedMotion;
    if (
      hp !== latestHpRatio ||
      anim !== latestPlayerState ||
      debt !== latestStaticDebt ||
      state.qualityTier !== latestQualityTier ||
      reduced !== latestReducedMotion
    ) {
      changed = true;
    }
    latestHpRatio = hp;
    latestPlayerState = anim;
    latestStaticDebt = debt;
    latestQualityTier = state.qualityTier;
    latestReducedMotion = reduced;
    if (state.reducedMotion !== undefined) orbit.setReducedMotion(reduced);
    return changed;
  }

  return {
    sync,
    applyGlowAtTime,
    reducedMotion: () => latestReducedMotion,
    telemetry: () => ({
      weaponClass: weaponRig.currentWeapon(),
      dominantAilment: lastGlowState.dominantAilment,
      emissiveHex: lastGlowState.emissiveHex,
      emissiveStrength: lastGlowState.emissiveStrength,
      lightHex: lastGlowState.lightHex,
      lightIntensity: lastGlowState.lightIntensity,
      maxCalibration,
      equippedSlots: equippedSlotsCount,
    }),
  };
}
