/** What the character's state changes on the figure: weapon, armor accents and the ailment glow. */

import type * as THREE from 'three/webgpu';
import type { TierName } from '../../../../engine/quality';
import { MAX_CALIBRATION, type WeaponClass } from '../../../../sim/items';
import { AILMENT_IDS, type AilmentsSnapshot, DEFAULT_CHASSIS_PROFILE_ID } from '../../../../sim/systems';
import type { PlayerAnim } from '../../../../sim/world/traits';
import { impossibleOf } from '../../../contracts/impossibleArsenal';
import { WeaponHolder } from '../../../view/actors/arsenal/impossible/holder';
import { figureMaker } from '../../../view/actors/arsenal/impossible/models';
import { syncHeroAilmentGlow } from '../../../view/actors/heroMesh';
import {
  computePlayerGlowState,
  type PlayerGlowRig,
  type PlayerGlowState,
} from '../../../view/actors/playerGlow';
import { readEquippedWeaponClass, type WeaponMountRig } from '../../../view/actors/weaponMounts';
import type { PreviewRig } from './model';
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
  readonly couture: PreviewRig;
  readonly weaponRig: WeaponMountRig;
  readonly glowRig: PlayerGlowRig;
  readonly rimLight: THREE.DirectionalLight;
  readonly orbit: RigOrbitState;
}

export function createRigAppearance(parts: AppearanceParts, initialReducedMotion: boolean) {
  const { couture, weaponRig, glowRig, rimLight, orbit } = parts;

  // Mutable snapshot state (copied by value into scalars to remain read-only and allocation-free per tick)
  const stacks = new Map<string, number>();
  let latestAilments: AilmentsSnapshot | null = null;
  let latestHpRatio = 1;
  let ownModel: string | null = null;
  const holder = new WeaponHolder(figureMaker());
  let latestPlayerState: PlayerAnim | string = 'idle';
  let latestStaticDebt = 0;
  let latestQualityTier: TierName | undefined;
  let latestReducedMotion = initialReducedMotion;
  let latestReduceFlashing = false;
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
      reduceFlashing: latestReduceFlashing,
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
    syncHeroAilmentGlow(couture.rigGroup, {
      emissiveHex: lastGlowState.emissiveHex,
      emissiveStrength: clampedEmissive,
      stripFault: lastGlowState.stripFault,
    });
    rimLight.color.setHex(lastGlowState.lightHex);
  };

  function sync(state: RigViewportSyncState): boolean {
    // 1. Live weapon silhouette swap (O(1), zero allocations)
    const nextWeapon = resolveWeaponClass(state);
    let changed = nextWeapon !== weaponRig.currentWeapon();
    if (changed) weaponRig.syncWeapon(nextWeapon);

    ownModel = impossibleOf(state.equipped?.weapon);

    // 2. Read-only armor slot accents & calibration glow
    const eq = state.equipped;
    let peakCal = 0;
    let eqCount = 0;

    if (eq?.weapon) {
      eqCount += 1;
      if (eq.weapon.calibration > peakCal) peakCal = eq.weapon.calibration;
    }

    if (couture.loadout.sync(state.character?.chassisProfileId ?? DEFAULT_CHASSIS_PROFILE_ID, eq))
      changed = true;
    for (const slot of ARMOR_PREVIEW_SLOTS) {
      const item = eq?.[slot] ?? null;
      if (item) {
        eqCount += 1;
        if (item.calibration > peakCal) peakCal = item.calibration;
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
    latestReduceFlashing = state.reduceFlashing ?? latestReduceFlashing;
    if (state.reducedMotion !== undefined) orbit.setReducedMotion(reduced);
    return changed;
  }

  /** Shows the own model of a weapon of the two highest tiers. True if the picture has changed. */
  function holdWeapon(time: number): boolean {
    const shown = weaponRig.currentWeapon();
    const mesh = shown ? weaponRig.slots[shown].children[0] : undefined;
    return holder.hold(mesh ?? null, ownModel, latestReducedMotion ? null : time);
  }

  return {
    sync,
    holdWeapon,
    /** The heads of the own poles reach higher than the picture. */
    zoom: () => (ownModel && weaponRig.currentWeapon() === 'halberd' ? 0.84 : 1),
    dispose: () => holder.dispose(),
    qualityTier: () => latestQualityTier,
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
