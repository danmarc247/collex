import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  COURSE_BOLLARD_SPECS,
  createHubMovementCourseView,
  LED_TEXTURE_HEIGHT,
  LED_TEXTURE_WIDTH,
  MAX_MOVEMENT_COURSE_DRAW_CALLS,
  SPRINT_GATE_PHASE_COLORS,
} from '../../../src/game/view/level/hubMovementCourseView';
import {
  createSprintGate,
  DEFAULT_SPRINT_GATE_CONFIG,
  DEFAULT_SPRINT_ZONES,
  finishSprintGate,
  formatSprintLedText,
  resetSprintGate,
  type SprintGateState,
  startSprintGate,
  stepSprintGate,
  TRACTION_SURFACE_META,
} from '../../../src/sim/systems/hubSprintGate';

function freezeSprintState(state: SprintGateState): SprintGateState {
  return Object.freeze({
    ...state,
    surfaceTicks: Object.freeze({ ...state.surfaceTicks }),
  });
}

function countLitLedPixels(data: Uint8Array): number {
  let lit = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    if (r > 35 || g > 35 || b > 35) lit++;
  }
  return lit;
}

function hashLedBytes(data: Uint8Array): number {
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) {
    h ^= data[i] ?? 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('hubMovementCourseView — three/webgpu-only imports & TSL node materials', () => {
  test('imports strictly from three/webgpu with zero legacy WebGL or non-deterministic calls', () => {
    const sourcePath = resolve(import.meta.dirname, '../../../src/game/view/level/hubMovementCourseView.ts');
    const source = readFileSync(sourcePath, 'utf8');

    const codeWithoutComments = source
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

    const importLines = codeWithoutComments
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('import ') || (l.startsWith('export ') && l.includes(' from ')));

    const threeImports = importLines.filter((l) => /['"]three/.test(l));
    expect(threeImports).toHaveLength(1);
    expect(threeImports[0]).toMatch(/from ['"]three\/webgpu['"]/);

    expect(codeWithoutComments).not.toMatch(/from ['"]three['"]/);
    expect(codeWithoutComments).not.toMatch(/from ['"]three\/tsl['"]/);
    expect(codeWithoutComments).not.toMatch(/WebGLRenderer/);
    expect(codeWithoutComments).not.toMatch(
      /ShaderMaterial|RawShaderMaterial|onBeforeCompile|EffectComposer/,
    );
    expect(codeWithoutComments).not.toMatch(/Math\.random\s*\(|Date\.now\s*\(/);
  });

  test('uses only MeshStandardNodeMaterial and MeshBasicNodeMaterial within <= 8 draw calls', () => {
    const parent = new THREE.Group();
    const view = createHubMovementCourseView(parent);

    expect(parent.children).toContain(view.group);
    expect(view.group.name).toBe('hub_movement_course');
    expect(view.drawCallEstimate()).toBeLessThanOrEqual(MAX_MOVEMENT_COURSE_DRAW_CALLS);
    expect(view.drawCallEstimate()).toBe(7);

    const meshMaterials: THREE.Material[] = [];
    view.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        meshMaterials.push(obj.material as THREE.Material);
      }
    });
    expect(meshMaterials.length).toBe(7);
    for (const mat of meshMaterials) {
      const isNodeMat =
        mat instanceof THREE.MeshStandardNodeMaterial || mat instanceof THREE.MeshBasicNodeMaterial;
      expect(isNodeMat).toBe(true);
    }

    view.dispose();
    expect(parent.children).not.toContain(view.group);
    expect(view.drawCallEstimate()).toBe(0);
  });
});

describe('hubMovementCourseView — 4 traction strips & angled hex-bollard slalom posts', () => {
  test('renders 4 traction surface strips aligned with DEFAULT_SPRINT_ZONES and highlights active surface', () => {
    const view = createHubMovementCourseView();

    expect(view.stripsMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(view.stripsMesh.count).toBe(4);
    expect(view.stripsMesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);

    const kindAttr = view.stripsMesh.geometry.getAttribute('aSurfaceKind') as THREE.InstancedBufferAttribute;
    const colorAttr = view.stripsMesh.geometry.getAttribute('aAccentColor') as THREE.InstancedBufferAttribute;
    const activeAttr = view.stripsMesh.geometry.getAttribute('aActive') as THREE.InstancedBufferAttribute;
    expect(kindAttr).toBeInstanceOf(THREE.InstancedBufferAttribute);
    expect(colorAttr).toBeInstanceOf(THREE.InstancedBufferAttribute);
    expect(activeAttr).toBeInstanceOf(THREE.InstancedBufferAttribute);

    const tmpMat = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScl = new THREE.Vector3();
    const tmpColor = new THREE.Color();

    DEFAULT_SPRINT_ZONES.forEach((zone, idx) => {
      view.stripsMesh.getMatrixAt(idx, tmpMat);
      tmpMat.decompose(tmpPos, tmpQuat, tmpScl);

      const expectedCx = (zone.bounds.minX + zone.bounds.maxX) * 0.5;
      const expectedCz = (zone.bounds.minZ + zone.bounds.maxZ) * 0.5;
      const expectedW = zone.bounds.maxX - zone.bounds.minX;
      const expectedD = zone.bounds.maxZ - zone.bounds.minZ;

      expect(tmpPos.x).toBeCloseTo(expectedCx, 5);
      expect(tmpPos.z).toBeCloseTo(expectedCz, 5);
      expect(tmpScl.x).toBeCloseTo(expectedW, 5);
      expect(tmpScl.z).toBeCloseTo(expectedD, 5);
      expect(kindAttr.getX(idx)).toBe(idx);

      tmpColor.setHex(TRACTION_SURFACE_META[zone.surface].accentHex);
      expect(colorAttr.getX(idx)).toBeCloseTo(tmpColor.r, 5);
      expect(colorAttr.getY(idx)).toBeCloseTo(tmpColor.g, 5);
      expect(colorAttr.getZ(idx)).toBeCloseTo(tmpColor.b, 5);
      expect(activeAttr.getX(idx)).toBe(0);
    });

    // Step through each traction strip in sim and confirm active strip highlight tracks activeSurface
    let state = createSprintGate();
    state = stepSprintGate(state, { x: 10.5, z: 14 }).state; // entry gate -> running

    const zoneCenters = [
      { surface: 'concrete', x: 13.5, z: 14, idx: 0 },
      { surface: 'wet_asphalt', x: 18.5, z: 14, idx: 1 },
      { surface: 'cyan_paint', x: 23.5, z: 14, idx: 2 },
      { surface: 'ferrofluid', x: 28.5, z: 14, idx: 3 },
    ] as const;

    for (const zc of zoneCenters) {
      state = stepSprintGate(state, { x: zc.x, z: zc.z }).state;
      expect(state.activeSurface).toBe(zc.surface);
      view.sync(freezeSprintState(state));
      for (let i = 0; i < 4; i++) {
        expect(activeAttr.getX(i)).toBe(i === zc.idx ? 1 : 0);
      }
    }

    // Outside all zones clears active surface highlight
    view.sync(freezeSprintState(createSprintGate()));
    for (let i = 0; i < 4; i++) {
      expect(activeAttr.getX(i)).toBe(0);
    }

    view.dispose();
  });

  test('renders instanced angled hex-bollard slalom posts staggered along the corridor', () => {
    const view = createHubMovementCourseView();

    expect(view.bollardsMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(view.bollardsMesh.count).toBe(COURSE_BOLLARD_SPECS.length);
    expect(view.bollardsMesh.count).toBeGreaterThanOrEqual(6);
    expect(view.bollardsMesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);

    const cylGeo = view.bollardsMesh.geometry as THREE.CylinderGeometry;
    expect(cylGeo.parameters.radialSegments).toBe(6);

    const tmpMat = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScl = new THREE.Vector3();
    const laneBounds = DEFAULT_SPRINT_GATE_CONFIG.laneBounds;
    expect(laneBounds).not.toBeNull();

    let prevX = -Infinity;
    let northCount = 0;
    let southCount = 0;
    for (let i = 0; i < view.bollardsMesh.count; i++) {
      view.bollardsMesh.getMatrixAt(i, tmpMat);
      tmpMat.decompose(tmpPos, tmpQuat, tmpScl);

      const spec = COURSE_BOLLARD_SPECS[i];
      expect(spec).toBeDefined();
      expect(tmpPos.x).toBeCloseTo(spec?.x ?? 0, 5);
      expect(tmpPos.z).toBeCloseTo(spec?.z ?? 0, 5);
      expect(tmpPos.x).toBeGreaterThan(prevX);
      prevX = tmpPos.x;

      if (laneBounds) {
        expect(tmpPos.x).toBeGreaterThan(laneBounds.minX);
        expect(tmpPos.x).toBeLessThan(laneBounds.maxX);
        expect(tmpPos.z).toBeGreaterThan(laneBounds.minZ);
        expect(tmpPos.z).toBeLessThan(laneBounds.maxZ);
      }

      if (tmpPos.z < 14) northCount++;
      if (tmpPos.z > 14) southCount++;

      // Non-identity angled quaternion
      expect(Math.abs(tmpQuat.w)).toBeLessThan(0.999);
    }

    expect(northCount).toBeGreaterThanOrEqual(3);
    expect(southCount).toBeGreaterThanOrEqual(3);

    view.dispose();
  });
});

describe('hubMovementCourseView — laser gate pylons & wall LED best-tick board', () => {
  test('shifts entry/exit pylon & beam colors cleanly across idle, running, and finished phases', () => {
    const view = createHubMovementCourseView();

    expect(view.gatePylonsMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(view.gatePylonsMesh.count).toBe(4);
    expect(view.gatePylonsMesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);

    expect(view.gateBeamsMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(view.gateBeamsMesh.count).toBe(6);
    expect(view.gateBeamsMesh.material).toBeInstanceOf(THREE.MeshBasicNodeMaterial);
    const beamMat = view.gateBeamsMesh.material as THREE.MeshBasicNodeMaterial;
    expect(beamMat.transparent).toBe(true);
    expect(beamMat.depthWrite).toBe(false);
    expect(beamMat.blending).toBe(THREE.AdditiveBlending);

    const entryUniform = view.gatePylonsMesh.userData.entryColorUniform as THREE.UniformNode<
      'color',
      THREE.Color
    >;
    const exitUniform = view.gatePylonsMesh.userData.exitColorUniform as THREE.UniformNode<
      'color',
      THREE.Color
    >;
    expect(entryUniform.value).toBeInstanceOf(THREE.Color);
    expect(exitUniform.value).toBeInstanceOf(THREE.Color);

    // 1) idle
    let state = createSprintGate();
    view.sync(freezeSprintState(state));
    const idleEntryHex = entryUniform.value.getHex();
    const idleExitHex = exitUniform.value.getHex();
    expect(idleEntryHex).toBe(SPRINT_GATE_PHASE_COLORS.idle.entry);
    expect(idleExitHex).toBe(SPRINT_GATE_PHASE_COLORS.idle.exit);
    expect(view.gatePylonsMesh.userData.phase).toBe('idle');
    expect(view.gateBeamsMesh.userData.phase).toBe('idle');

    // 2) running
    state = startSprintGate(state).state;
    for (let t = 0; t < 25; t++) {
      state = stepSprintGate(state, { x: 23.5, z: 14 }).state;
    }
    view.sync(freezeSprintState(state));
    const runningEntryHex = entryUniform.value.getHex();
    const runningExitHex = exitUniform.value.getHex();
    expect(runningEntryHex).toBe(SPRINT_GATE_PHASE_COLORS.running.entry);
    expect(runningExitHex).toBe(SPRINT_GATE_PHASE_COLORS.running.exit);
    expect(runningEntryHex).not.toBe(idleEntryHex);
    expect(runningExitHex).not.toBe(idleExitHex);
    expect(view.gatePylonsMesh.userData.phase).toBe('running');

    // 3) finished
    state = finishSprintGate(state).state;
    view.sync(freezeSprintState(state));
    const finishedEntryHex = entryUniform.value.getHex();
    const finishedExitHex = exitUniform.value.getHex();
    expect(finishedEntryHex).toBe(SPRINT_GATE_PHASE_COLORS.finished.entry);
    expect(finishedExitHex).toBe(SPRINT_GATE_PHASE_COLORS.finished.exit);
    expect(finishedEntryHex).not.toBe(runningEntryHex);
    expect(finishedEntryHex).not.toBe(idleEntryHex);
    expect(finishedExitHex).not.toBe(runningExitHex);
    expect(finishedExitHex).not.toBe(idleExitHex);
    expect(view.gatePylonsMesh.userData.phase).toBe('finished');

    // 4) reset -> idle
    state = resetSprintGate(state).state;
    view.sync(freezeSprintState(state));
    expect(entryUniform.value.getHex()).toBe(SPRINT_GATE_PHASE_COLORS.idle.entry);
    expect(exitUniform.value.getHex()).toBe(SPRINT_GATE_PHASE_COLORS.idle.exit);

    view.dispose();
  });

  test('renders wall LED best-tick board DataTexture adjacent to exit gate and re-rasterizes only on change', () => {
    const view = createHubMovementCourseView();

    expect(view.ledBoardGroup.position.x).toBeGreaterThan(30);
    expect(view.ledHousingMesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
    expect(view.ledScreenMesh.material).toBeInstanceOf(THREE.MeshBasicNodeMaterial);
    expect(view.ledTexture).toBeInstanceOf(THREE.DataTexture);
    expect(view.ledTexture.image.width).toBe(LED_TEXTURE_WIDTH);
    expect(view.ledTexture.image.height).toBe(LED_TEXTURE_HEIGHT);

    const data = view.ledTexture.image.data as Uint8Array;
    const initialLit = countLitLedPixels(data);
    const initialHash = hashLedBytes(data);
    expect(initialLit).toBeGreaterThan(20);
    expect(view.ledScreenMesh.userData.ledDisplayText).toBe('BEST: --');
    expect(view.ledScreenMesh.userData.renderCount).toBe(1);

    // Steady-state sync with unchanged state does NOT re-rasterize the LED texture
    const idleState = freezeSprintState(createSprintGate());
    view.sync(idleState);
    view.sync(idleState);
    expect(view.ledScreenMesh.userData.renderCount).toBe(1);
    expect(hashLedBytes(data)).toBe(initialHash);

    // Completing a run updates LED board text and pixel buffer
    let runState = createSprintGate();
    runState = startSprintGate(runState).state;
    for (let i = 0; i < 41; i++) {
      runState = stepSprintGate(runState, { x: 23.5, z: 14 }).state;
    }
    runState = finishSprintGate(runState).state;
    view.sync(freezeSprintState(runState));

    const expectedText = formatSprintLedText(41);
    expect(view.ledScreenMesh.userData.ledDisplayText).toBe(expectedText);
    expect(view.ledScreenMesh.userData.renderCount).toBe(2);
    const finishedLit = countLitLedPixels(data);
    const finishedHash = hashLedBytes(data);
    expect(finishedLit).toBeGreaterThan(initialLit);
    expect(finishedHash).not.toBe(initialHash);

    // Resetting back to idle preserves bestTicks text but shifts LED highlight color from finished green to standby amber
    const resetState = freezeSprintState(resetSprintGate(runState).state);
    view.sync(resetState);
    expect(view.ledScreenMesh.userData.ledDisplayText).toBe(expectedText);
    expect(view.ledScreenMesh.userData.renderCount).toBe(3);
    expect(hashLedBytes(data)).not.toBe(finishedHash);

    // Calling sync again with same resetState performs zero re-rasterizations
    view.sync(resetState);
    expect(view.ledScreenMesh.userData.renderCount).toBe(3);
    runState = startSprintGate(resetSprintGate(runState).state).state;
    for (let i = 0; i < 30; i++) runState = stepSprintGate(runState, { x: 23.5, z: 14 }).state;
    view.sync(freezeSprintState(finishSprintGate(runState).state));
    expect(view.ledScreenMesh.userData.ledDisplayText).toBe(formatSprintLedText(30));
    expect(hashLedBytes(data)).not.toBe(finishedHash);
    view.dispose();
  });

  test('sync() performs zero per-frame allocations and handles dispose() idempotently', () => {
    const sourcePath = resolve(import.meta.dirname, '../../../src/game/view/level/hubMovementCourseView.ts');
    const source = readFileSync(sourcePath, 'utf8');
    const syncBodyStart = source.indexOf('const sync = (');
    const syncBodyEnd = source.indexOf('const drawCallEstimate =');
    const syncBody = source.slice(syncBodyStart, syncBodyEnd);
    expect(syncBody).not.toMatch(/\bnew\s+[A-Za-z]/);

    const view = createHubMovementCourseView();
    let stateA = createSprintGate(35);
    stateA = startSprintGate(stateA).state;
    stateA = stepSprintGate(stateA, { x: 23.5, z: 14 }).state;
    const frozenA = freezeSprintState(stateA);

    let stateB = createSprintGate(28);
    stateB = startSprintGate(stateB).state;
    stateB = stepSprintGate(stateB, { x: 28.5, z: 14 }).state;
    stateB = finishSprintGate(stateB).state;
    const frozenB = freezeSprintState(stateB);

    const activeArrayRef = (view.stripsMesh.geometry.getAttribute('aActive') as THREE.BufferAttribute).array;
    const ledDataRef = view.ledTexture.image.data;
    const entryColorRef = (
      view.gatePylonsMesh.userData.entryColorUniform as THREE.UniformNode<'color', THREE.Color>
    ).value;
    const exitColorRef = (
      view.gatePylonsMesh.userData.exitColorUniform as THREE.UniformNode<'color', THREE.Color>
    ).value;
    const childrenSnapshot = view.group.children.slice();

    const addSpy = vi.spyOn(view.group, 'add');
    const removeSpy = vi.spyOn(view.group, 'remove');
    const clearSpy = vi.spyOn(view.group, 'clear');
    const setMatrixSpy = vi.spyOn(view.stripsMesh, 'setMatrixAt');
    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matDisposeSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

    for (let i = 0; i < 300; i++) {
      view.sync(i % 2 === 0 ? frozenA : frozenB, 1 / 60);
    }

    expect(addSpy).not.toHaveBeenCalled();
    expect(removeSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(setMatrixSpy).not.toHaveBeenCalled();
    expect(geoDisposeSpy).not.toHaveBeenCalled();
    expect(matDisposeSpy).not.toHaveBeenCalled();

    expect((view.stripsMesh.geometry.getAttribute('aActive') as THREE.BufferAttribute).array).toBe(
      activeArrayRef,
    );
    expect(view.ledTexture.image.data).toBe(ledDataRef);
    expect(
      (view.gatePylonsMesh.userData.entryColorUniform as THREE.UniformNode<'color', THREE.Color>).value,
    ).toBe(entryColorRef);
    expect(
      (view.gatePylonsMesh.userData.exitColorUniform as THREE.UniformNode<'color', THREE.Color>).value,
    ).toBe(exitColorRef);
    expect(view.group.children).toEqual(childrenSnapshot);

    const uniqueGeos = new Set<THREE.BufferGeometry>();
    const uniqueMats = new Set<THREE.Material>();
    view.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        uniqueGeos.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          for (const m of obj.material) uniqueMats.add(m);
        } else {
          uniqueMats.add(obj.material);
        }
      }
    });

    const ledTexDispose = vi.spyOn(view.ledTexture, 'dispose');

    view.dispose();
    view.dispose(); // idempotent

    expect(geoDisposeSpy).toHaveBeenCalledTimes(uniqueGeos.size);
    expect(matDisposeSpy).toHaveBeenCalledTimes(uniqueMats.size);
    expect(ledTexDispose).toHaveBeenCalledTimes(1);
    expect(view.group.children).toHaveLength(0);
    expect(view.drawCallEstimate()).toBe(0);

    // Post-dispose sync is a safe no-op
    expect(() => view.sync(frozenA, 1 / 60)).not.toThrow();
  });
});
