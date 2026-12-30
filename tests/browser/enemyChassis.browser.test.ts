import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { loadCharacter } from '../../src/engine/assets/loader';
import { CharacterRig } from '../../src/game/view/actors/character';
import { addChassisBatches, attachSciFiChassis } from '../../src/game/view/actors/enemyMesh';
import type { FigureBatches, FigureSpec } from '../../src/game/view/actors/figureBatches';
import { leanCharacter } from '../../src/game/view/actors/leanRig';
import { mergeCharacter } from '../../src/game/view/actors/rig';
import { ENEMY_MESH } from '../../src/game/view/actors/tuning';

const KINDS = ['standin', 'runner', 'enforcer', 'heretic'] as const;

test.each(KINDS)(
  '%s: arms reach to the hands, legs from the hips to the boots on the floor',
  async (kind) => {
    const geometries = new Map<string, THREE.BufferGeometry>();
    const batches = {
      addFigure: (f: FigureSpec) => {
        for (const j of f.joints) geometries.set(j.key, j.geometry);
      },
    };
    const dispose = addChassisBatches(batches as unknown as FigureBatches, 1);
    const material = new THREE.MeshBasicMaterial();
    const rig = new CharacterRig(
      leanCharacter(mergeCharacter(await loadCharacter(ENEMY_MESH[kind]))),
      material,
    );
    const chassis = attachSciFiChassis(rig, kind);
    rig.root.updateMatrixWorld(true);

    const boxes = (key: string) =>
      chassis.parts
        .filter((p) => p.key === key)
        .map((p) => {
          const g = geometries.get(key) as THREE.BufferGeometry;
          const at = new THREE.Matrix4().multiplyMatrices(p.node.matrixWorld, p.local ?? new THREE.Matrix4());
          return new THREE.Box3()
            .setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute)
            .applyMatrix4(at);
        });
    const hip = rig.bones.find((b) => /upperleg/i.test(b.name)) as THREE.Bone;
    const hipY = hip.getWorldPosition(new THREE.Vector3()).y;

    const thighs = boxes('thigh');
    const shins = boxes('shin');
    const boots = boxes('boot');
    expect([thighs, shins, boots].map((l) => l.length)).toEqual([2, 2, 2]);
    for (const [i, boot] of boots.entries()) {
      const [thigh, shin] = [thighs[i], shins[i]] as [THREE.Box3, THREE.Box3];
      expect(Math.abs(boot.min.y), 'foot height').toBeLessThan(0.03);
      expect(shin.intersectsBox(boot), 'ankle closed').toBe(true);
      expect(thigh.intersectsBox(shin), 'knee closed').toBe(true);
      expect(thigh.max.y, 'top of the leg').toBeLessThan(hipY + 0.06);
    }
    const [helm, torso, waist, pelvis] = ['helm', 'torso', 'waist', 'pelvis'].map(
      (k) => boxes(k)[0],
    ) as THREE.Box3[];
    // The neck is the second, thinner copy of the waist.
    const neck = boxes('waist')[1] as THREE.Box3;
    expect(helm?.intersectsBox(neck), 'neck meets the head').toBe(true);
    expect(neck.intersectsBox(torso as THREE.Box3), 'neck meets the torso').toBe(true);
    expect(torso?.intersectsBox(waist as THREE.Box3), 'chest closed').toBe(true);
    expect(waist?.intersectsBox(pelvis as THREE.Box3), 'waist closed').toBe(true);
    const arms = boxes('forearm');
    expect(arms).toHaveLength(2);
    for (const [i, upper] of boxes('upperArm').entries())
      expect(upper.intersectsBox(arms[i] as THREE.Box3), 'elbow closed').toBe(true);
    for (const side of ['l', 'r']) {
      const wrist = rig.bones.find((b) => b.name.replaceAll('.', '') === `hand${side}`) as THREE.Bone;
      const at = wrist.getWorldPosition(new THREE.Vector3());
      expect(Math.min(...arms.map((b) => b.distanceToPoint(at))), `gap at wrist ${side}`).toBeLessThan(0.06);
    }

    chassis.dispose();
    rig.dispose();
    material.dispose();
    dispose();
  },
);

function comparePoses(baseline: CharacterRig, compact: CharacterRig, required?: Set<number>) {
  for (const clip of ['Idle', 'Spawn_Ground', 'Idle', 'Running_A', 'Hit_A']) {
    for (const rig of [baseline, compact]) {
      expect(rig.has(clip)).toBe(true);
      rig.play(clip, 0.1);
    }
    for (let frame = 0; frame < 10; frame++) {
      for (const rig of [baseline, compact]) {
        rig.update(1 / 60);
        rig.root.updateMatrixWorld(true);
      }
      for (const [i, bone] of baseline.bones.entries()) {
        if (required && !required.has(i)) continue;
        const other = compact.bones[i];
        if (!other) throw new Error('missing bone');
        const error = bone.matrixWorld.elements.reduce(
          (max, v, j) => Math.max(max, Math.abs(v - (other.matrixWorld.elements[j] ?? NaN))),
          0,
        );
        if (error !== 0) expect(error, bone.name).toBeLessThan(1e-6);
      }
    }
  }
}

test('the crowd idle drops redundant bindings and keeps every bone pose through a spawn fade', async () => {
  const template = await loadCharacter(ENEMY_MESH.standin);
  const merged = mergeCharacter(template);
  const original = new Map(template.clips.map((clip) => [clip.name, clip]));
  const material = new THREE.MeshBasicMaterial();
  const baseline = new CharacterRig({ ...merged, clips: original }, material);
  const compact = new CharacterRig(merged, material);
  try {
    const before = original.get('Idle')?.tracks.length ?? 0;
    const after = merged.clips.get('Idle')?.tracks.length ?? 0;
    expect(before).toBeGreaterThan(0);
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThanOrEqual(before * 0.75);
    comparePoses(baseline, compact);
  } finally {
    baseline.dispose();
    compact.dispose();
    material.dispose();
    merged.geometry.dispose();
  }
});

test.each(KINDS)('%s: crowd clips keep all deform and attachment transforms', async (kind) => {
  const template = await loadCharacter(kind);
  const merged = mergeCharacter(template, kind);
  const material = new THREE.MeshBasicMaterial();
  const baseline = new CharacterRig(
    { ...merged, clips: new Map(template.clips.map((c) => [c.name, c])) },
    material,
  );
  const crowd = new CharacterRig(merged, material);
  try {
    const tracks = merged.clips.get('Idle')?.tracks.length ?? 0;
    expect(tracks).toBe(46);
    const indices = merged.geometry.getAttribute('skinIndex');
    const weights = merged.geometry.getAttribute('skinWeight');
    const required = new Set<number>();
    for (let i = 0; i < indices.count; i++) {
      for (let j = 0; j < 4; j++) {
        if (weights.getComponent(i, j) > 0) required.add(indices.getComponent(i, j));
      }
    }
    for (const [i, bone] of baseline.bones.entries()) {
      if (!/IK|control-/.test(bone.name)) required.add(i);
    }
    expect(required.size).toBeGreaterThanOrEqual(23);
    comparePoses(baseline, crowd, required);
  } finally {
    baseline.dispose();
    crowd.dispose();
    merged.geometry.dispose();
    material.dispose();
  }
});
