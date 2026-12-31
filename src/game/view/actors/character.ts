/**
 * Character rig wrapper: one skinned figure with its mixer and a small, allocation-free blend
 * stack. Cross-fades are done here instead of with AnimationAction.crossFadeTo so that interrupted
 * fades (attack into dodge into hit within a few frames) always resolve to weights summing to 1.
 *
 * Two ways to drive a clip:
 * - looped: the mixer advances it with `timeScale` (locomotion, idles)
 * - driven: `setTime()` pins it to a time computed from simulation steps (attacks, dodges, hits,
 *   deaths), so animation and gameplay never drift apart and test frames are exact.
 */

import * as THREE from 'three/webgpu';
import { dropDrawn } from '../../../engine/forgetDrawn';
import { cloneRig, type RigTemplate } from './rig';

interface Layer {
  action: THREE.AnimationAction | null;
  name: string;
  weight: number;
  /** Weight change per second (positive fades in, negative fades out). */
  rate: number;
  driven: boolean;
}

const MAX_LAYERS = 4;
/** `rotation` of a bone in a figure is never read: only its quaternion counts. */
const ANGLES_STAY = () => {};
/** Three keeps this out of its types; tests/unit/actors/stance/budget.test.ts tells when it changes. */
type Watched = { _onChange(callback: () => void): void };
const strideClip = /^(Walking_|Running_|Hound_(Walk|Run))/;
/** Cubic easing, normalized with the other active layers after an interrupted blend. */
export const blendWeight = (weight: number) => weight * weight * (3 - 2 * weight);

export class CharacterRig {
  /** Positioned and rotated by the view; holds the scaled model. */
  readonly root = new THREE.Group();
  /** Leans for flinches; child of root. */
  readonly lean = new THREE.Group();
  readonly model: THREE.Object3D;
  /** Carries the skin and the values of the figure (rig.ts). Never drawn. */
  readonly mesh: THREE.SkinnedMesh;
  readonly mixer: THREE.AnimationMixer;
  /** Weapon slots. A costume with its own skeleton (heroMesh.ts) points these at its own bones. */
  handR: THREE.Object3D | null;
  handL: THREE.Object3D | null;
  readonly bones: THREE.Bone[];
  private readonly clips: Map<string, THREE.AnimationClip>;
  private readonly layers: Layer[] = [];
  /** Name of the clip in front (fading in or fully in). */
  current = '';
  /** Seconds of mixer time not yet applied (far actors update every few frames). */
  acc = 0;
  /** Mixer speed chosen by the state machine this frame (0 holds the pose). */
  speedNow = 1;
  get driven() {
    return this.layers[0]?.driven === true;
  }
  /**
   * Called after every mixer update with the frame time: a costume on its own skeleton copies the
   * pose here (heroMesh.ts). Render-side only.
   */
  afterUpdate: ((dt: number) => void) | null = null;
  /** Skinned costume shown instead of `mesh` (the hero K-04); afterimages clone it. */
  costume: THREE.SkinnedMesh | null = null;
  /** Stride lengthening asked by the locomotion state (read by the hero skeleton; 1 = as authored). */
  stride = 1;
  plantFeet = false;
  /** Normalised cycle offset, assigned once when a pooled figure enters the world. */
  loopPhase = 0;

  constructor(merged: RigTemplate) {
    const c = cloneRig(merged);
    this.model = c.root;
    this.mesh = c.mesh;
    this.handR = c.handR;
    this.handL = c.handL;
    this.bones = this.mesh.skeleton.bones;
    // Every write to a turn would make the Euler angles anew, which nobody reads on a bone: a fifth of the cost of a pose.
    for (const b of this.bones) (b.quaternion as unknown as Watched)._onChange(ANGLES_STAY);
    this.clips = merged.clips;
    this.mixer = new THREE.AnimationMixer(this.model);
    this.lean.add(this.model);
    this.root.add(this.lean);
    for (let i = 0; i < MAX_LAYERS; i++) {
      this.layers.push({ action: null, name: '', weight: 0, rate: 0, driven: false });
    }
  }

  has(name: string): boolean {
    return this.clips.has(name);
  }

  duration(name: string): number {
    return this.clips.get(name)?.duration ?? 1;
  }

  /**
   * Makes `name` the front clip, fading over `blend` seconds. Calling again with the same clip only
   * updates its speed. `driven` clips do not advance by themselves (see setTime).
   */
  play(name: string, blend: number, timeScale = 1, driven = false, restart = false): void {
    const top = this.layers[0] as Layer;
    if (top.name === name && top.action && !restart) {
      top.action.timeScale = driven ? 0 : timeScale;
      top.driven = driven;
      return;
    }
    const clip = this.clips.get(name);
    if (!clip) return;
    // Carry the footfall across locomotion changes. Simulation-driven clips always use setTime.
    let phase = 0;
    if (!restart && !driven) {
      if (strideClip.test(name)) {
        phase =
          top.action && !top.driven && strideClip.test(top.name)
            ? top.action.time / Math.max(0.0001, top.action.getClip().duration)
            : this.loopPhase;
      } else if (!top.action) phase = this.loopPhase;
    }
    // Rotate layers down; the last one is dropped (its action stopped) if still in use.
    const last = this.layers[MAX_LAYERS - 1] as Layer;
    last.action?.stop();
    for (let i = MAX_LAYERS - 1; i > 0; i--) {
      const a = this.layers[i] as Layer;
      const b = this.layers[i - 1] as Layer;
      a.action = b.action;
      a.name = b.name;
      a.weight = b.weight;
      a.driven = b.driven;
      a.rate = blend > 0 ? -1 / blend : -1e9;
    }
    // If the same clip still lingers in a lower layer, take it out of the stack (one action per clip).
    let existingWeight = 0;
    for (let i = 1; i < MAX_LAYERS; i++) {
      const l = this.layers[i] as Layer;
      if (l.name === name) {
        existingWeight = l.weight;
        l.action = null;
        l.name = '';
        l.weight = 0;
      }
    }
    const action = this.mixer.clipAction(clip);
    action.enabled = true;
    action.setLoop(driven ? THREE.LoopOnce : THREE.LoopRepeat, Number.POSITIVE_INFINITY);
    action.clampWhenFinished = true;
    if (restart || existingWeight === 0) {
      action.reset();
      if (phase) action.time = phase * clip.duration;
    }
    action.timeScale = driven ? 0 : timeScale;
    action.play();
    top.action = action;
    top.name = name;
    top.weight = blend > 0 ? existingWeight : 1;
    top.rate = blend > 0 ? 1 / blend : 1e9;
    top.driven = driven;
    this.current = name;
  }

  /** Pins the front clip to `t` seconds (clamped inside the clip). */
  setTime(t: number): void {
    const top = this.layers[0] as Layer;
    if (!top.action) return;
    const d = top.action.getClip().duration;
    top.action.time = Math.min(Math.max(0, t), d - 1e-4);
  }

  /** Sets the speed of the front clip without changing it. */
  setSpeed(timeScale: number): void {
    const top = this.layers[0] as Layer;
    if (top.action && !top.driven) top.action.timeScale = timeScale;
  }

  /** Advances fades by dt and the mixer by dt * speed. speed 0 holds the pose (frozen). */
  update(dt: number, speed = 1): void {
    let total = 0;
    for (let i = 0; i < MAX_LAYERS; i++) {
      const l = this.layers[i] as Layer;
      if (!l.action) continue;
      l.weight = Math.min(1, Math.max(0, l.weight + l.rate * dt));
      if (i > 0 && l.weight <= 0) {
        // Faded out: stop unless the same action is the front one.
        if (l.action !== (this.layers[0] as Layer).action) l.action.stop();
        l.action = null;
        l.name = '';
        continue;
      }
      total += blendWeight(l.weight);
    }
    const inv = total > 0 ? 1 / total : 0;
    for (let i = 0; i < MAX_LAYERS; i++) {
      const l = this.layers[i] as Layer;
      if (l.action) l.action.setEffectiveWeight(blendWeight(l.weight) * inv);
    }
    this.mixer.update(dt * speed);
    this.afterUpdate?.(dt);
  }

  /** Connects the clips to the bones ahead of time; otherwise the first play of each clip does it. */
  bindClips(names: Iterable<string>): void {
    for (const name of names) this.play(name, 0);
    this.reset();
  }

  /** Stops everything and resets the pose, before the rig goes back to its pool. */
  reset(): void {
    this.mixer.stopAllAction();
    for (const l of this.layers) {
      l.action = null;
      l.name = '';
      l.weight = 0;
      l.rate = 0;
    }
    this.loopPhase = 0;
    this.current = '';
    this.acc = 0;
    this.speedNow = 1;
    this.stride = 1;
    this.plantFeet = false;
    this.lean.rotation.set(0, 0, 0);
    this.root.visible = true;
    this.root.scale.setScalar(1);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.mesh.skeleton.dispose();
    dropDrawn(this.root);
  }
}

/** Pool of rigs per character id: level changes and deaths reuse figures instead of cloning. */
export class RigPool {
  private free = new Map<string, CharacterRig[]>();
  created = 0;

  acquire(id: string, make: () => CharacterRig): CharacterRig {
    const list = this.free.get(id);
    const r = list?.pop();
    if (r) return r;
    this.created++;
    return make();
  }

  /** Puts `n` ready rigs aside, so the first sight of a crowd clones nothing. */
  prewarm(id: string, n: number, make: () => CharacterRig): void {
    for (let i = this.free.get(id)?.length ?? 0; i < n; i++) {
      this.created++;
      this.release(id, make());
    }
  }

  /** Every rig of a character that waits in the pool. */
  waiting(id: string): readonly CharacterRig[] {
    return this.free.get(id) ?? [];
  }

  release(id: string, rig: CharacterRig): void {
    rig.reset();
    rig.root.removeFromParent();
    let list = this.free.get(id);
    if (!list) {
      list = [];
      this.free.set(id, list);
    }
    list.push(rig);
  }

  dispose(): void {
    for (const list of this.free.values()) for (const r of list) r.dispose();
    this.free.clear();
  }
}
