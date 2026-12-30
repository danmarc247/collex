/**
 * Stands the clips of the bosses on the floor. The clips turn thighs and knees without raising the hips, so a
 * foot sank by up to a fifteenth of the body and a fallen boss lay by a fifth of it in the ground. For every
 * key this finds the lowest corner of the legs and raises the hips by what is missing. Joint names, joint
 * places, turns and lengths of the clips stay as they were.
 */
import * as THREE from 'three';

/** Standing only breathes by a hair's breadth; lifting it would take the breath away. */
const LEAVE = new Set(['Idle']);
const LEGS = /^(UpLeg|Leg)_/;

/** The node tree of `doc` as plain three objects. */
function treeOf(doc) {
  const twin = new Map();
  const copy = (node) => {
    const o = new THREE.Object3D();
    o.position.fromArray(node.getTranslation());
    o.quaternion.fromArray(node.getRotation());
    o.scale.fromArray(node.getScale());
    twin.set(node, o);
    for (const child of node.listChildren()) o.add(copy(child));
    return o;
  };
  const top = new THREE.Object3D();
  for (const node of doc.getRoot().listScenes()[0].listChildren()) top.add(copy(node));
  return { top, twin };
}

/** `pieces`: closed shapes with `joint` and `pos`, as the Blender bench wrote them. Returns the lift per clip. */
export function groundClips(doc, pieces) {
  const { top, twin } = treeOf(doc);
  const skin = doc.getRoot().listSkins()[0];
  const binds = skin.getInverseBindMatrices();
  const legs = [];
  skin.listJoints().forEach((joint, i) => {
    if (!LEGS.test(joint.getName())) return;
    const bind = new THREE.Matrix4().fromArray(binds.getElement(i, []));
    const points = pieces
      .filter((p) => p.joint === joint.getName())
      .flatMap((p) =>
        Array.from({ length: p.pos.length / 3 }, (_, k) =>
          new THREE.Vector3().fromArray(p.pos, k * 3).applyMatrix4(bind),
        ),
      );
    legs.push({ bone: twin.get(joint), points });
  });
  const at = new THREE.Vector3();
  const lowest = () => {
    top.updateMatrixWorld(true);
    let low = Number.POSITIVE_INFINITY;
    for (const { bone, points } of legs)
      for (const p of points) low = Math.min(low, at.copy(p).applyMatrix4(bone.matrixWorld).y);
    return low;
  };
  const floor = lowest();
  const rest = new Map([...twin.values()].map((o) => [o, [o.position.clone(), o.quaternion.clone()]]));
  const lifts = {};
  for (const clip of doc.getRoot().listAnimations()) {
    if (LEAVE.has(clip.getName())) continue;
    const tracks = clip.listChannels().map((c) => ({
      path: c.getTargetPath(),
      name: c.getTargetNode().getName(),
      bone: twin.get(c.getTargetNode()),
      times: c.getSampler().getInput().getArray(),
      out: c.getSampler().getOutput(),
      sampler: c.getSampler(),
    }));
    const hips = tracks.find((t) => t.name === 'Hips' && t.path === 'translation');
    if (!hips) throw new Error(`${clip.getName()}: the hips do not move`);
    for (const t of tracks)
      if (t.times.length !== hips.times.length)
        throw new Error(`${clip.getName()}: ${t.name} has other keys`);
    const moved = Float32Array.from(hips.out.getArray());
    let most = 0;
    for (let k = 0; k < hips.times.length; k++) {
      for (const [o, [p, q]] of rest) {
        o.position.copy(p);
        o.quaternion.copy(q);
      }
      for (const t of tracks) {
        const value = t.out.getElement(k, []);
        if (t.path === 'rotation') t.bone.quaternion.fromArray(value);
        else if (t.path === 'translation') t.bone.position.fromArray(value);
      }
      const lift = Math.max(0, floor - lowest());
      most = Math.max(most, lift);
      const up = hips.bone.parent.getWorldPosition(at.clone()).setY(0);
      const from = hips.bone.parent.worldToLocal(up.clone());
      const by = hips.bone.parent.worldToLocal(up.clone().setY(lift)).sub(from);
      moved[k * 3] += by.x;
      moved[k * 3 + 1] += by.y;
      moved[k * 3 + 2] += by.z;
    }
    // Clips may share one list of places, so each gets its own.
    hips.sampler.setOutput(hips.out.clone().setArray(moved).setNormalized(false));
    lifts[clip.getName()] = most;
  }
  return lifts;
}
