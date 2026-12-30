/**
 * Armour that touches nobody. Every plate has its place around one joint of the wearer and hurries there a little late,
 * so it seems to have weight. How late is limited, and a limb that comes near pushes it aside (evade.ts).
 * Plates that stand `still` are worn: they sit on their joint like any other armour, and only give way.
 */
import * as THREE from 'three/webgpu';
import type { ItemSlot } from '../../../../../sim/items';
import { CASTS } from '../../../../contracts/impossibleArmour';
import { evade, type Pushed, placeBody } from './evade';
import type { Figure } from './holder';
import { type Movement, poseParts } from './motion';

/** Seconds a plate is behind, the most it can be behind in metres and radians, what counts as a jump elsewhere,
 * and seconds it takes to come back after it was pushed aside. */
export const LATE = {
  place: 0.05,
  turn: 0.07,
  metres: 0.035,
  radians: 0.14,
  jump: 1.5,
  sway: 0.022,
  back: 0.12,
} as const;

/** What the plates hang on. */
export interface Wearer {
  readonly root: THREE.Object3D;
  /** Where a corner of the drawing pose goes with this joint, seen from `root`. */
  joint(name: string, out: THREE.Matrix4): THREE.Matrix4;
}

interface Plate extends Pushed {
  readonly place: THREE.Vector3;
  readonly turn: THREE.Quaternion;
}

const joint = new THREE.Matrix4();
const local = new THREE.Matrix4();
const one = new THREE.Vector3(1, 1, 1);
const size = new THREE.Vector3();
const place = new THREE.Vector3();
const turn = new THREE.Quaternion();
const facing = new THREE.Quaternion();
const back = new THREE.Quaternion();
const from = new THREE.Vector3();
const speed = new THREE.Vector3();

/** One model and its plates. */
class Cast {
  private figure: Figure | null = null;
  private wearer: Wearer | null = null;
  private plates: Plate[] = [];
  /** The wearer's place in the last picture, and their speed as the plates still believe it to be. */
  private readonly was = new THREE.Vector3();
  private readonly drift = new THREE.Vector3();
  private fresh = true;

  /** Slots whose standard piece stays away. Empty until the model is ready. */
  readonly own = new Set<ItemSlot>();

  constructor(
    private readonly make: (id: string) => Figure | null,
    private readonly model: string,
  ) {}

  /**
   * Call after the joints have moved. `dt`: seconds since the last picture, or null to hang still without delay.
   * `time`: as for the weapons. True if other pieces are seen than before.
   */
  wear(wearer: Wearer | null, slots: ReadonlySet<ItemSlot>, dt: number | null, time: number | null): boolean {
    if (!wearer || slots.size === 0) return this.drop();
    if (this.wearer?.root !== wearer.root) this.drop();
    this.wearer = wearer;
    if (!this.figure) {
      this.figure = this.make(this.model);
      if (!this.figure) return false;
      wearer.root.add(this.figure.root);
      this.plates = this.figure.parts.map(() => ({
        place: new THREE.Vector3(),
        turn: new THREE.Quaternion(),
        away: 0,
        lies: false,
      }));
      this.fresh = true;
    }
    let changed = this.own.size !== slots.size;
    for (const slot of slots) if (!this.own.has(slot)) changed = true;
    if (changed) {
      this.own.clear();
      for (const slot of slots) this.own.add(slot);
    }
    poseParts(this.figure.parts, this.figure.moves, time);
    this.follow(this.figure, wearer, dt);
    return changed;
  }

  shadow(cast: boolean): void {
    this.figure?.shadow(cast);
  }

  private follow({ parts, moves, feelers }: Figure, wearer: Wearer, dt: number | null): void {
    wearer.root.matrixWorld.decompose(from, facing, size);
    back.copy(facing).invert();
    const still = dt === null || this.fresh || from.distanceTo(this.was) > LATE.jump;
    if (still || dt <= 0) speed.set(0, 0, 0);
    else speed.subVectors(from, this.was).divideScalar(dt);
    if (still) this.drift.copy(speed);
    else if (dt > 0) this.drift.lerp(speed, 1 - Math.exp(-dt / 0.16));
    this.was.copy(from);
    this.fresh = false;
    // Setting off leaves the plates behind, stopping lets them run on.
    speed.sub(this.drift).multiplyScalar(-LATE.sway);
    const near = still ? 1 : 1 - Math.exp(-dt / LATE.place);
    const ease = still ? 0 : Math.exp(-dt / LATE.back);
    const nearTurn = still ? 1 : 1 - Math.exp(-dt / LATE.turn);
    if (feelers) placeBody(wearer.joint);
    for (const [i, move] of moves.entries()) {
      const part = parts[i] as THREE.Bone;
      const plate = this.plates[i] as Plate;
      const { bone, slot } = move as Movement;
      part.scale.setScalar(slot && this.own.has(slot) ? 1 : 0);
      if (!bone) continue;
      local.compose(part.position, part.quaternion, one).premultiply(wearer.joint(bone, joint));
      local.decompose(place, turn, size);
      const seated = move.kind === 'still';
      if (seated) {
        part.position.copy(place);
        part.quaternion.copy(turn);
      } else {
        // Turned as in the world, but counted from the wearer: running in a straight line leaves nothing behind.
        place.applyQuaternion(facing);
        turn.premultiply(facing);
        plate.place.lerp(place, near);
        const far = plate.place.distanceTo(place);
        if (far > LATE.metres) plate.place.lerp(place, 1 - LATE.metres / far);
        plate.turn.slerp(turn, nearTurn);
        const wide = plate.turn.angleTo(turn);
        if (wide > LATE.radians) plate.turn.slerp(turn, 1 - LATE.radians / wide);
        part.position.copy(plate.place).add(speed);
        const all = part.position.distanceTo(place);
        if (all > LATE.metres) part.position.lerp(place, 1 - LATE.metres / all);
        part.position.applyQuaternion(back);
        part.quaternion.copy(back).multiply(plate.turn);
      }
      const watched = feelers?.[i];
      if (!watched || !part.scale.x) continue;
      plate.away *= ease;
      evade(part.position, part.quaternion, watched, move.axis, plate, seated ? bone : undefined);
      // Between two limbs there is no way out: such a plate folds up until there is room again.
      if (!plate.lies)
        part.scale.setScalar(1 - THREE.MathUtils.smoothstep(plate.away / watched.radius, 1.1, 1.9));
    }
  }

  private drop(): boolean {
    const changed = this.own.size > 0;
    this.own.clear();
    this.wearer = null;
    if (this.figure) {
      this.figure.root.removeFromParent();
      this.figure.dispose();
      this.figure = null;
    }
    return changed;
  }

  dispose(): void {
    this.drop();
  }
}

/** The armour of both tiers on one wearer: each slot shows the plates of its own model. */
export class WornCast {
  /** Slots whose standard piece stays away. Empty until the models are ready. */
  readonly own = new Set<ItemSlot>();
  private readonly casts: readonly {
    readonly cast: Cast;
    readonly model: string;
    readonly slots: Set<ItemSlot>;
  }[];

  constructor(make: (id: string) => Figure | null, models: readonly string[] = CASTS) {
    this.casts = models.map((model) => ({ model, cast: new Cast(make, model), slots: new Set<ItemSlot>() }));
  }

  /** `worn`: the slots with a model of their own (`wornOwn`). See `Cast.wear`. */
  wear(
    wearer: Wearer | null,
    worn: ReadonlyMap<ItemSlot, string>,
    dt: number | null,
    time: number | null,
  ): boolean {
    let changed = false;
    for (const { cast, model, slots } of this.casts) {
      slots.clear();
      for (const [slot, id] of worn) if (id === model) slots.add(slot);
      if (cast.wear(wearer, slots, dt, time)) changed = true;
    }
    if (!changed) return false;
    this.own.clear();
    for (const { cast } of this.casts) for (const slot of cast.own) this.own.add(slot);
    return true;
  }

  shadow(cast: boolean): void {
    for (const c of this.casts) c.cast.shadow(cast);
  }

  dispose(): void {
    for (const { cast } of this.casts) cast.dispose();
    this.own.clear();
  }
}
