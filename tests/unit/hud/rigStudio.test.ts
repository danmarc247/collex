import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createRigViewport } from '../../../src/game/hud/character/rigViewport';
import { cornersOf } from '../../../src/game/hud/character/rigViewport/framing';
import { buildPreviewRig } from '../../../src/game/hud/character/rigViewport/model';
import { createRigOrbitState } from '../../../src/game/hud/character/rigViewport/orbit';
import { createPreviewScene, turnAt } from '../../../src/game/hud/character/rigViewport/scene';
import { idleAt, idleJoint } from '../../../src/game/view/actors/heroIdle';
import { standingAt } from '../../../src/game/view/actors/heroStance';
import { setStudioZone, studioEdge } from '../../../src/game/view/actors/heroStudio';
import { PLAYER_GLOW_COLORS } from '../../../src/game/view/actors/playerGlow';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { WEAPON_CLASSES } from '../../../src/sim/items';
import { heroPortrait } from './helpers/heroPortrait';

const viewport = (reducedMotion = false) => createRigViewport({ reducedMotion, width: 388, height: 526 });

/** Lowest and highest corner of the picture, and the widest: 1 is the border. */
function extent(camera: THREE.PerspectiveCamera, meshes: readonly THREE.Mesh[]) {
  camera.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  const out = { low: 1, high: -1, wide: 0 };
  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false);
    const at = mesh.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i += 3) {
      p.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).project(camera);
      out.low = Math.min(out.low, p.y);
      out.high = Math.max(out.high, p.y);
      out.wide = Math.max(out.wide, Math.abs(p.x));
    }
  }
  return out;
}

// Scenario: Figure fills the frame
test('figure and weapon fill at least 85 % of the height and are never cut', async () => {
  const rig = buildPreviewRig();
  rig.setFigure(await heroPortrait());
  const body = rig.rigGroup.getObjectByName('k04_figure') as THREE.Mesh;
  for (const weaponClass of [null, ...WEAPON_CLASSES]) {
    const view = viewport();
    view.setActive(true);
    view.sync({ weaponClass, reducedMotion: false });
    for (const [w, h] of [
      [388, 526],
      [280, 300],
    ] as const) {
      view.resize(w, h);
      for (const pitch of [0, 1, -1]) {
        view.orbit.resetOrbit(true);
        view.orbit.dragDelta(0, pitch * 9999, true);
        for (let turn = 0; turn < 8; turn++) {
          view.tick(1 / 60);
          const held: THREE.Mesh[] = [];
          view.weaponRig.group.traverseVisible((o) => {
            if ((o as THREE.Mesh).geometry?.getAttribute('position')) held.push(o as THREE.Mesh);
          });
          const seen = extent(view.camera, [body, ...held]);
          const label = `${weaponClass} ${w}x${h} pitch ${pitch} turn ${turn}`;
          expect(seen.low, label).toBeGreaterThan(-1);
          expect(seen.high, label).toBeLessThan(1);
          expect(seen.wide, label).toBeLessThan(1);
          // Sideways a long gun needs the width. The view that opens has the full height.
          if (pitch === 0 && turn === 0 && w === 388)
            expect((seen.high - seen.low) / 2, label).toBeGreaterThanOrEqual(0.85);
          view.orbit.dragDelta(Math.PI / 4 / 0.0085, 0, true);
        }
      }
    }
    view.dispose();
  }
  rig.dispose();
});

// Scenario: Figure fills the frame
test('a weapon on bones is measured where its bones hold it', () => {
  const geometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
  const weights = Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
  const bone = new THREE.Bone();
  mesh.add(bone);
  mesh.bind(new THREE.Skeleton([bone], [new THREE.Matrix4()]), new THREE.Matrix4());
  bone.position.y = 2.4;
  const hand = new THREE.Group().add(mesh);
  const root = new THREE.Group().add(hand);
  expect(Math.max(...cornersOf(root, hand).map((p) => p.y))).toBeGreaterThan(2.44);
});

describe('light of the character screen', () => {
  // Scenario: One hard lamp
  test('the key leads by far, and no light washes the shadows', () => {
    const { scene } = createPreviewScene(createRigOrbitState(), 388, 526);
    const power = (name: string) => (scene.getObjectByName(name) as THREE.Light).intensity;
    expect(power('k04_key_light') / power('k04_ambient_light')).toBeGreaterThan(20);
    expect(power('k04_key_light') / power('k04_rim_light')).toBeGreaterThan(3);
  });

  // Scenario: The streak travels while the figure turns
  test('key and edge stay beside the camera, the bar moves against the turn', () => {
    const { studio, light, scene } = createPreviewScene(createRigOrbitState(), 388, 526);
    const key = scene.getObjectByName('k04_key_light') as THREE.Light;
    const from = (x: number, z: number, yaw: number) =>
      Math.atan2(Math.sin(Math.atan2(x, z) - yaw), Math.cos(Math.atan2(x, z) - yaw));
    const seen = [-0.5, 0, 0.5].map((turn) => {
      light(0.36 + turn, turn);
      return {
        key: from(key.position.x, key.position.z, 0.36 + turn),
        bar: from(studio.bar.value.x, studio.bar.value.y, 0.36 + turn),
      };
    });
    expect(seen[0]?.key).toBeCloseTo(seen[2]?.key as number, 5);
    expect((seen[0]?.bar as number) - (seen[2]?.bar as number)).toBeGreaterThan(1);
  });

  // Scenario: Edge in the palette of the Zone
  test('the edge has the hue of the Zone, and an ailment takes it over', () => {
    setStudioZone('amber_dew');
    expect(studioEdge.value.getHex()).toBe(ZONE_PALETTES.amber_dew.accent);
    const view = viewport();
    view.setActive(true);
    view.sync({ hp: 100, hpMax: 100 });
    view.tick(1 / 60);
    const rim = view.scene.getObjectByName('k04_rim_light') as THREE.Light;
    expect(rim.color.getHex()).toBe(ZONE_PALETTES.amber_dew.accent);
    view.sync({ hp: 10, hpMax: 100 });
    view.tick(1 / 60);
    // The warning beats, so it is at most a seventh of the way back to the calm colour.
    const warn = new THREE.Color(PLAYER_GLOW_COLORS.lowHpWarning);
    const apart = (a: THREE.Color, b: THREE.Color) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
    const whole = apart(warn, new THREE.Color(PLAYER_GLOW_COLORS.baselineCyan));
    expect(apart(rim.color, warn)).toBeLessThan(whole * 0.16);
    view.dispose();
    setStudioZone('corroded_noir');
  });
});

describe('small movements', () => {
  const at = (t: number) => idleAt(t, new THREE.Vector3());

  // Scenario: Alive at rest
  test('breathes, shifts its weight and glances at the wrist now and then', () => {
    const all = Array.from({ length: 1200 }, (_, i) => at(i / 20));
    const range = (k: 'x' | 'y' | 'z') =>
      Math.max(...all.map((s) => s[k])) - Math.min(...all.map((s) => s[k]));
    expect(range('x')).toBeGreaterThan(0.008);
    expect(range('y')).toBeGreaterThan(0.03);
    expect(range('z')).toBeCloseTo(1, 3);
    expect(all.filter((s) => s.z > 0).length / all.length).toBeLessThan(0.35);
    for (let i = 1; i < all.length; i++) {
      expect(Math.abs((all[i]?.y as number) - (all[i - 1]?.y as number))).toBeLessThan(0.0015);
      expect(Math.abs((all[i]?.z as number) - (all[i - 1]?.z as number))).toBeLessThan(0.08);
    }
  });

  test('the glance brings the wrist before the body, and soles never move', () => {
    const state = new THREE.Vector3(0, 0.02, 1);
    const wrist = standingAt('wristl').applyMatrix4(idleJoint('wristl', state, new THREE.Matrix4()));
    expect(wrist.z).toBeGreaterThan(0.12);
    expect(wrist.y).toBeGreaterThan(1.05);
    expect(wrist.x).toBeLessThan(standingAt('wristl').x);
    const foot = standingAt('footl').applyMatrix4(idleJoint('footl', state, new THREE.Matrix4()));
    expect(foot.distanceTo(standingAt('footl'))).toBeLessThan(1e-6);
  });

  // Scenario: Still with reduced motion
  test('the figure does not breathe, shift or glance with reduced motion', () => {
    const [still, moving] = [viewport(true), viewport()];
    for (const view of [still, moving]) {
      view.setActive(true);
      view.sync({ weaponClass: 'halberd' });
      view.tick(1 / 60);
    }
    // The hand follows the same numbers as the surface of the figure.
    const hand = (v: typeof still) =>
      v.rigGroup.getObjectByName('k04_hand_r')?.position.clone() as THREE.Vector3;
    const [a, b] = [hand(still), hand(moving)];
    let [moved, held] = [0, 0];
    for (let i = 0; i < 90; i++) {
      for (const view of [still, moving]) view.tick(0.1);
      held = Math.max(held, hand(still).distanceTo(a));
      moved = Math.max(moved, hand(moving).distanceTo(b));
    }
    expect(held).toBe(0);
    expect(moved).toBeGreaterThan(0.005);
    still.dispose();
    moving.dispose();
  });

  test('nothing turns or moves with reduced motion', () => {
    expect(turnAt(0)).toBe(0);
    const [still, moving] = [viewport(true), viewport()];
    for (const view of [still, moving]) {
      view.setActive(true);
      view.sync({ weaponClass: 'halberd' });
      view.tick(1 / 60);
    }
    const [a, b] = [still, moving].map((v) => v.camera.position.clone()) as [THREE.Vector3, THREE.Vector3];
    const hand = still.weaponRig.group.getWorldPosition(new THREE.Vector3());
    for (let i = 0; i < 90; i++) for (const view of [still, moving]) view.tick(0.1);
    expect(still.camera.position.distanceTo(a)).toBe(0);
    expect(still.weaponRig.group.getWorldPosition(new THREE.Vector3()).distanceTo(hand)).toBe(0);
    expect(moving.camera.position.distanceTo(b)).toBeGreaterThan(0.3);
    still.dispose();
    moving.dispose();
  });
});
