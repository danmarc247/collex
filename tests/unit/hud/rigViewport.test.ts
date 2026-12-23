import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import {
  createRigOrbitState,
  createRigViewport,
  DEFAULT_ORBIT_DISTANCE,
  DEFAULT_ORBIT_PITCH,
  DEFAULT_ORBIT_YAW,
  K04_COUTURE_PALETTE,
  MAX_ORBIT_PITCH,
  MIN_ORBIT_PITCH,
  ORBIT_CAMERA_TARGET_Y,
  RIG_PREVIEW_MAX_EMISSIVE,
  type RigViewportRenderer,
  type RigViewportSyncState,
} from '../../../src/game/hud/character/rigViewport';
import { PLAYER_GLOW_COLORS } from '../../../src/game/view/actors/playerGlow';
import {
  ITEM_SLOTS,
  type Item,
  type Tier,
  WEAPON_CLASSES,
  type WeaponClass,
} from '../../../src/sim/items/types';
import type { AilmentsSnapshot } from '../../../src/sim/systems/ailments';
import { readModuleSource } from '../fixtures/moduleSource';

function makeItem(id: number, over: Partial<Item> = {}): Item {
  return {
    id,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: `Item ${id}`,
    tier: 1 as Tier,
    level: 5,
    weaponClass: 'halberd',
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 50,
    ...over,
  };
}

function makeAilments(active?: {
  id: 'burn' | 'poison' | 'shock';
  stacks?: number;
  remainingSteps?: number;
}): AilmentsSnapshot {
  const base: AilmentsSnapshot = {
    burn: { active: false, buildup: 0, threshold: 100, stacks: 0, remainingSteps: 0, immunitySteps: 0 },
    poison: { active: false, buildup: 0, threshold: 100, stacks: 0, remainingSteps: 0, immunitySteps: 0 },
    shock: { active: false, buildup: 0, threshold: 100, stacks: 0, remainingSteps: 0, immunitySteps: 0 },
  };
  if (active) {
    base[active.id] = {
      active: true,
      buildup: 0,
      threshold: 100,
      stacks: active.stacks ?? 2,
      remainingSteps: active.remainingSteps ?? 180,
      immunitySteps: 0,
    };
  }
  return base;
}

describe('createRigOrbitState', () => {
  test('pointer drag updates target yaw/pitch, clamps pitch, and damps smoothly', () => {
    const orbit = createRigOrbitState({ reducedMotion: false });
    expect(orbit.yaw).toBeCloseTo(DEFAULT_ORBIT_YAW, 6);
    expect(orbit.pitch).toBeCloseTo(DEFAULT_ORBIT_PITCH, 6);
    expect(orbit.isSettled).toBe(true);

    orbit.dragDelta(120, -25);
    expect(orbit.targetYaw).toBeGreaterThan(DEFAULT_ORBIT_YAW);
    expect(orbit.targetPitch).toBeLessThan(DEFAULT_ORBIT_PITCH);
    // Damping has not stepped yet, so current yaw lags targetYaw.
    expect(orbit.yaw).toBeCloseTo(DEFAULT_ORBIT_YAW, 6);
    expect(orbit.isSettled).toBe(false);

    for (let i = 0; i < 60; i++) {
      orbit.stepDampedOrbit(1 / 60);
    }
    expect(orbit.yaw).toBeCloseTo(orbit.targetYaw, 3);
    expect(orbit.pitch).toBeCloseTo(orbit.targetPitch, 3);

    // Pitch clamps cleanly on extreme vertical drags.
    orbit.dragDelta(0, 10_000);
    expect(orbit.targetPitch).toBe(MAX_ORBIT_PITCH);
    orbit.dragDelta(0, -20_000);
    expect(orbit.targetPitch).toBe(MIN_ORBIT_PITCH);

    // NaN/Infinity deltas are safely ignored.
    const beforeYaw = orbit.targetYaw;
    orbit.dragDelta(Number.NaN, Number.POSITIVE_INFINITY);
    expect(orbit.targetYaw).toBe(beforeYaw);
  });

  test('supports Arrow/Q/E keyboard orbit, gamepad deadzone, resetOrbit, and reducedMotion snap', () => {
    const orbit = createRigOrbitState({ reducedMotion: false });

    // Keyboard object flags + Set<string>
    orbit.stepKeyOrbit({ right: true }, 0.1);
    const afterRight = orbit.targetYaw;
    expect(afterRight).toBeGreaterThan(DEFAULT_ORBIT_YAW);

    orbit.stepKeyOrbit(new Set(['KeyQ']), 0.1);
    expect(orbit.targetYaw).toBeCloseTo(DEFAULT_ORBIT_YAW, 6);

    orbit.stepKeyOrbit(new Set(['ArrowUp']), 0.05);
    expect(orbit.targetPitch).toBeLessThan(DEFAULT_ORBIT_PITCH);

    // Gamepad stick inside deadzone causes zero drift
    const yawBeforePad = orbit.targetYaw;
    const pitchBeforePad = orbit.targetPitch;
    orbit.stepGamepadOrbit(0.08, -0.05, 0.25);
    expect(orbit.targetYaw).toBe(yawBeforePad);
    expect(orbit.targetPitch).toBe(pitchBeforePad);

    // Gamepad stick outside deadzone rotates smoothly
    orbit.stepGamepadOrbit(0.85, 0.4, 0.1);
    expect(orbit.targetYaw).toBeGreaterThan(yawBeforePad);
    expect(orbit.targetPitch).toBeGreaterThan(pitchBeforePad);

    // Reset restores initial orbit target
    orbit.resetOrbit();
    expect(orbit.targetYaw).toBe(DEFAULT_ORBIT_YAW);
    expect(orbit.targetPitch).toBe(DEFAULT_ORBIT_PITCH);

    // Reduced motion snaps immediately on every input
    orbit.setReducedMotion(true);
    orbit.dragDelta(60, 20);
    expect(orbit.yaw).toBe(orbit.targetYaw);
    expect(orbit.pitch).toBe(orbit.targetPitch);
    expect(orbit.isSettled).toBe(true);

    orbit.stepKeyOrbit({ e: true }, 0.1);
    expect(orbit.yaw).toBe(orbit.targetYaw);

    orbit.stepGamepadOrbit(-0.9, 0, 0.1);
    expect(orbit.yaw).toBe(orbit.targetYaw);

    orbit.resetOrbit();
    expect(orbit.yaw).toBe(DEFAULT_ORBIT_YAW);
    expect(orbit.pitch).toBe(DEFAULT_ORBIT_PITCH);

    // Camera placement preserves exact orbital radius around target
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 25);
    orbit.applyToCamera(camera);
    const dx = camera.position.x;
    const dy = camera.position.y - ORBIT_CAMERA_TARGET_Y;
    const dz = camera.position.z;
    expect(Math.hypot(dx, dy, dz)).toBeCloseTo(DEFAULT_ORBIT_DISTANCE, 5);
  });
});

describe('createRigViewport', () => {
  test('builds headless K-04 couture 3-material PBR split scene without WebGL context', () => {
    const viewport = createRigViewport({ reducedMotion: true });

    expect(viewport.scene.name).toBe('k04_rig_viewport_scene');
    expect(viewport.rigGroup.name).toBe('k04_preview_rig');
    expect(viewport.glowRig.light.name).toBe('k04_player_light');
    expect(viewport.scene.children).toContain(viewport.rigGroup);
    expect(viewport.scene.children).toContain(viewport.glowRig.light);

    const helmet = viewport.rigGroup.getObjectByName('k04_helmet') as THREE.Mesh;
    const visor = viewport.rigGroup.getObjectByName('k04_visor') as THREE.Mesh;
    const carapace = viewport.rigGroup.getObjectByName('k04_carapace') as THREE.Mesh;
    const pauldron = viewport.rigGroup.getObjectByName('k04_pauldron_right') as THREE.Mesh;
    const bracer = viewport.rigGroup.getObjectByName('k04_bracer_left') as THREE.Mesh;
    const boot = viewport.rigGroup.getObjectByName('k04_boot_left') as THREE.Mesh;

    expect(helmet).toBeDefined();
    const front = new THREE.Raycaster(new THREE.Vector3(0, 1.59, 1), new THREE.Vector3(0, 0, -1));
    viewport.rigGroup.updateMatrixWorld(true);
    expect(front.intersectObjects([helmet, visor])[0]?.object.name).toBe('k04_visor');
    expect(visor).toBeDefined();
    expect(carapace).toBeDefined();
    expect(pauldron).toBeDefined();
    expect(bracer).toBeDefined();
    expect(boot).toBeDefined();

    const helmetMat = helmet.material as THREE.MeshPhysicalNodeMaterial;
    const carapaceMat = carapace.material as THREE.MeshStandardNodeMaterial;
    const pauldronMat = pauldron.material as THREE.MeshPhysicalNodeMaterial;
    const bracerMat = bracer.material as THREE.MeshStandardNodeMaterial;
    const bootMat = boot.material as THREE.MeshStandardNodeMaterial;

    expect(helmetMat.color.getHex()).toBe(K04_COUTURE_PALETTE.ceramicHelmet);
    expect(helmetMat.roughness).toBeCloseTo(0.1, 3);
    expect(carapaceMat.color.getHex()).toBe(K04_COUTURE_PALETTE.charcoalCarapace);
    expect(carapaceMat.roughness).toBeCloseTo(0.72, 3);
    expect(pauldronMat.color.getHex()).toBe(K04_COUTURE_PALETTE.crimsonPauldron);
    expect(bracerMat.metalness).toBeCloseTo(0.82, 3);
    expect(bootMat.metalness).toBeCloseTo(0.82, 3);

    viewport.dispose();
    expect(viewport.isDisposed()).toBe(true);
  });

  test('pauses strictly when closed: isActive() === false skips tick and cancels RAF', () => {
    const callbacks = new Map<number, FrameRequestCallback>();
    let nextId = 1;
    const scheduleFrame = vi.fn((cb: FrameRequestCallback) => {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    });
    const cancelFrame = vi.fn((id: number) => {
      callbacks.delete(id);
    });

    const viewport = createRigViewport({
      scheduleFrame,
      cancelFrame,
      reducedMotion: false,
    });

    // Starts closed / paused
    expect(viewport.isActive()).toBe(false);
    expect(viewport.isLoopScheduled()).toBe(false);
    expect(scheduleFrame).not.toHaveBeenCalled();

    // Dragging while closed does not advance tick when closed
    viewport.orbit.dragDelta(80, 10);
    const closedTick = viewport.tick(1 / 60);
    expect(closedTick).toBe(false);
    expect(viewport.getTelemetry().tickCount).toBe(0);
    expect(viewport.orbit.yaw).toBeCloseTo(DEFAULT_ORBIT_YAW, 6);

    // Opening schedules exactly one animation frame loop and runs ticks
    viewport.setActive(true);
    expect(viewport.isActive()).toBe(true);
    expect(viewport.isLoopScheduled()).toBe(true);
    expect(scheduleFrame).toHaveBeenCalledTimes(1);

    // Calling setActive(true) again does not double-schedule
    viewport.setActive(true);
    expect(scheduleFrame).toHaveBeenCalledTimes(1);

    // Drive one scheduled RAF callback
    const firstId = Array.from(callbacks.keys())[0] as number;
    const firstCb = callbacks.get(firstId) as FrameRequestCallback;
    callbacks.delete(firstId);
    firstCb(100);
    expect(viewport.getTelemetry().tickCount).toBe(1);
    expect(viewport.isLoopScheduled()).toBe(true);

    // Closing immediately cancels pending frame and halts future ticks
    viewport.setActive(false);
    expect(viewport.isActive()).toBe(false);
    expect(viewport.isLoopScheduled()).toBe(false);
    expect(cancelFrame).toHaveBeenCalledTimes(1);
    expect(callbacks.size).toBe(0);

    const tickAfterClose = viewport.tick(1 / 60);
    expect(tickAfterClose).toBe(false);
    expect(viewport.getTelemetry().tickCount).toBe(1);

    // Dispose cleans up permanently
    viewport.dispose();
    viewport.setActive(true);
    expect(viewport.isActive()).toBe(false);
    expect(viewport.tick(1 / 60)).toBe(false);
  });

  test('syncs all 5 weapon classes, armor slots, and active ailment glow read-only without mutating state', () => {
    const viewport = createRigViewport({ reducedMotion: true });
    viewport.setActive(true);

    // Verify all 5 weapon classes swap cleanly in O(1)
    for (const wc of WEAPON_CLASSES) {
      const weaponItem = Object.freeze(
        makeItem(100, { kind: 'weapon', weaponClass: wc, tier: 5, calibration: 15 }),
      );
      const chestItem = Object.freeze(
        makeItem(101, { kind: 'chest', weaponClass: null, tier: 4, calibration: 10 }),
      );
      const equipped = Object.freeze({
        weapon: weaponItem,
        head: null,
        chest: chestItem,
        gloves: null,
        boots: null,
        lanyard: null,
      });
      const state: RigViewportSyncState = Object.freeze({
        equipped,
        hp: 100,
        hpMax: 100,
        reducedMotion: true,
      });

      viewport.sync(state);

      expect(viewport.weaponRig.currentWeapon()).toBe(wc);
      expect(viewport.getTelemetry().weaponClass).toBe(wc);
      for (const candidate of WEAPON_CLASSES) {
        expect(viewport.weaponRig.slots[candidate].visible).toBe(candidate === wc);
      }
      expect(viewport.getTelemetry().equippedSlots).toBe(2);
      expect(viewport.getTelemetry().maxCalibration).toBe(15);
    }

    // Unarmed state hides all weapon slots
    viewport.sync({
      equipped: Object.fromEntries(ITEM_SLOTS.map((slot) => [slot, null])) as Record<string, null>,
      hp: 100,
      hpMax: 100,
    });
    expect(viewport.weaponRig.currentWeapon()).toBeNull();
    for (const wc of WEAPON_CLASSES) {
      expect(viewport.weaponRig.slots[wc].visible).toBe(false);
    }

    // Active burn ailment updates K-04 glow preview without mutating frozen ailments snapshot
    const burnAilments = makeAilments({ id: 'burn', stacks: 3 });
    Object.freeze(burnAilments.burn);
    Object.freeze(burnAilments);
    const burnSnapshotBefore = JSON.stringify(burnAilments);

    viewport.sync({
      ailments: burnAilments,
      hp: 80,
      hpMax: 100,
      reducedMotion: true,
    });
    viewport.tick(1 / 60);

    expect(JSON.stringify(burnAilments)).toBe(burnSnapshotBefore);
    expect(viewport.getTelemetry().dominantAilment).toBe('burn');
    expect(viewport.rigGroup.userData.ailmentHex).toBe(viewport.getTelemetry().emissiveHex);
    expect(viewport.glowRig.light.color.getHex()).toBe(viewport.getTelemetry().lightHex);
    // Burn is orange-amber (red channel dominates blue channel)
    const burnHex = viewport.getTelemetry().emissiveHex;
    const burnR = (burnHex >> 16) & 0xff;
    const burnB = burnHex & 0xff;
    expect(burnR).toBeGreaterThan(burnB);

    // Active shock ailment shifts glow to electric violet/cyan
    const shockAilments = makeAilments({ id: 'shock', stacks: 2 });
    Object.freeze(shockAilments.shock);
    Object.freeze(shockAilments);
    viewport.sync({ ailments: shockAilments, hp: 90, hpMax: 100, reducedMotion: true });
    expect(viewport.getTelemetry().dominantAilment).toBe('shock');
    const shockHex = viewport.getTelemetry().emissiveHex;
    const shockB = shockHex & 0xff;
    const shockR = (shockHex >> 16) & 0xff;
    expect(shockB).toBeGreaterThan(shockR);

    // Low-HP without ailments shifts glow toward arterial crimson warning while respecting bloom ceiling
    viewport.sync({
      ailments: makeAilments(),
      hp: 10,
      hpMax: 100,
      equipped: { weapon: makeItem(200, { calibration: 15, weaponClass: 'rifle' as WeaponClass }) },
      reducedMotion: true,
    });
    expect(viewport.getTelemetry().dominantAilment).toBeNull();
    const lowHpHex = viewport.getTelemetry().emissiveHex;
    expect(lowHpHex).not.toBe(PLAYER_GLOW_COLORS.baselineCyan);
    const accentMat = (viewport.rigGroup.getObjectByName('k04_visor_halo') as THREE.Mesh)
      .material as THREE.MeshStandardNodeMaterial;
    expect(accentMat.emissiveIntensity).toBeLessThanOrEqual(RIG_PREVIEW_MAX_EMISSIVE);

    viewport.dispose();
  });

  test('supports optional injected WebGPU/WebGL2 renderer and resize', async () => {
    const renderSpy = vi.fn();
    const setSizeSpy = vi.fn();
    const disposeSpy = vi.fn();
    const fakeRenderer: RigViewportRenderer = {
      render: renderSpy,
      setSize: setSizeSpy,
      dispose: disposeSpy,
      backend: { isWebGPUBackend: false },
    };

    const viewport = createRigViewport({
      width: 300,
      height: 360,
      forceWebGL: true,
      createRenderer: async () => fakeRenderer,
    });

    viewport.resize(420, 500);
    expect(viewport.camera.aspect).toBeCloseTo(420 / 500, 5);

    viewport.setActive(true);
    expect(viewport.tick(1 / 60)).toBe(true);
    viewport.dispose();
    expect(viewport.isDisposed()).toBe(true);
  });

  test('enforces three/webgpu-only import hygiene', () => {
    const raw = readModuleSource('src/game/hud/character/rigViewport.ts');
    const source = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

    expect(source).toMatch(/from\s+['"]three\/webgpu['"]/);
    expect(source).not.toMatch(/from\s+['"]three['"]/);
    expect(source).not.toMatch(/from\s+['"]three\/examples/);
    expect(source).not.toMatch(/\bWebGLRenderer\b/);
    expect(source).not.toMatch(/\bShaderMaterial\b/);
    expect(source).not.toMatch(/\bRawShaderMaterial\b/);
    expect(source).not.toMatch(/\bonBeforeCompile\b/);
    expect(source).not.toMatch(/\bEffectComposer\b/);
  });
});

test('turntable changes silhouette on respec and respects empty hands', () => {
  const view = createRigViewport({ reducedMotion: true });
  try {
    const kit = view.scene.getObjectByName('k04_loadout') as THREE.Mesh;
    expect(kit).toBeDefined();
    const counts = new Set<number>();
    for (const chassisProfileId of ['vanguard_breacher', 'arc_technician', 'optic_marksman'] as const) {
      view.sync({
        character: { chassisProfileId, hasWeapon: true, weaponClass: 'rifle' },
        equipped: { weapon: null },
      });
      expect(view.weaponRig.currentWeapon()).toBe(null);
      counts.add(kit.geometry.drawRange.count);
    }
    expect(counts.size).toBe(3);
  } finally {
    view.dispose();
  }
});

test('the inventory camera frames boots, head and all five held props at rest', () => {
  const view = createRigViewport({ width: 280, height: 196, reducedMotion: true });
  try {
    view.camera.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    for (const weaponClass of WEAPON_CLASSES) {
      view.sync({ weaponClass });
      view.scene.updateMatrixWorld(true);
      let extent = 0;
      view.rigGroup.traverseVisible((node) => {
        if (!(node instanceof THREE.Mesh) || node.name.startsWith('k04_turntable')) return;
        const pos = node.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld).project(view.camera);
          extent = Math.max(extent, Math.abs(v.x), Math.abs(v.y));
        }
      });
      expect.soft(extent, weaponClass).toBeLessThan(0.98);
    }
  } finally {
    view.dispose();
  }
});
