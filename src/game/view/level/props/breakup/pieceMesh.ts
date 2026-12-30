/**
 * Draws all pieces of a Zone with one draw, in the material of the furniture. The buffers have their full size from
 * the start and are divided into blocks of triangles: a piece takes the blocks it needs, and only what moves is
 * written again. Free blocks are empty triangles.
 */
import { attribute } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { crossfadeMask, leaving } from '../../../detail/crossfade';
import type { Body } from './body';
import type { Piece } from './piece';
import { LEAVES_FOR } from './pool';

/** Corners of one block: 24 triangles. */
const BLOCK = 72;
/** Blocks for each place of the pool. A piece needs 2 to 3, the largest 6. */
const PER_PLACE = 2.8;
/** How dark a piece is once it lies, the seconds until then, and the steps on the way. */
const DULL = { to: 0.56, over: 0.9, steps: 9 } as const;
/**
 * Pictures in which everything is sent once, behind the loading screen. A browser makes room for uploads when it
 * first needs it, and that took 200 ms at the first break.
 */
const REHEARSALS = 3;
const SINKS = 0.03;
/** Below this share of its colour a piece counts as burnt. */
const BURNT = 0.5;

const STILL = ['aSurf', 'aMat', 'uv'] as const;
const LOOK = ['color', 'aFade'] as const;
const MOVES = ['position', 'normal'] as const;
const SIZES = { position: 3, normal: 3, color: 3, aSurf: 4, aMat: 1, uv: 2, aFade: 1 } as const;
type Name = keyof typeof SIZES;

/** The blocks of a group of attributes that have to go to the graphics card. */
class Dirty {
  private readonly marks: Uint8Array;
  private any = false;
  constructor(
    blocks: number,
    private readonly attributes: readonly THREE.BufferAttribute[],
  ) {
    this.marks = new Uint8Array(blocks);
  }
  add(block: number): void {
    this.marks[block] = 1;
    this.any = true;
  }
  all(): void {
    this.marks.fill(1);
    this.any = true;
  }
  flush(): void {
    if (!this.any) return;
    this.any = false;
    for (const a of this.attributes) {
      a.clearUpdateRanges();
      a.needsUpdate = true;
    }
    const { marks } = this;
    for (let from = 0; from < marks.length; from++) {
      if (!marks[from]) continue;
      let to = from;
      while (to < marks.length && marks[to]) marks[to++] = 0;
      for (const a of this.attributes)
        a.addUpdateRange(from * BLOCK * a.itemSize, (to - from) * BLOCK * a.itemSize);
      from = to;
    }
  }
}

interface Place {
  piece: Piece | null;
  blocks: number[];
  tint: number;
  still: boolean;
}

const smooth = (age: number): number => Math.min(1, Math.ceil((age / DULL.over) * DULL.steps) / DULL.steps);

export class PieceMesh {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.NodeMaterial;
  private readonly data: Record<Name, Float32Array>;
  private readonly groups: Record<'still' | 'look' | 'moves', Dirty>;
  private readonly used: Uint8Array;
  private readonly places: Place[];
  private rehearsed = 0;
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly more = new THREE.Quaternion();
  private readonly matrix = new THREE.Matrix4();

  constructor(places: number, material: THREE.Material) {
    const blocks = Math.ceil(places * PER_PLACE);
    const geometry = new THREE.BufferGeometry();
    const made = {} as Record<Name, THREE.BufferAttribute>;
    for (const name of Object.keys(SIZES) as Name[]) {
      const a = new THREE.BufferAttribute(new Float32Array(blocks * BLOCK * SIZES[name]), SIZES[name]);
      a.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, a);
      made[name] = a;
    }
    // Drawn from the first picture on, so that nothing is left to prepare when something breaks.
    geometry.setDrawRange(0, BLOCK);
    this.data = Object.fromEntries(
      Object.entries(made).map(([name, a]) => [name, a.array as Float32Array]),
    ) as Record<Name, Float32Array>;
    const group = (names: readonly Name[]) =>
      new Dirty(
        blocks,
        names.map((n) => made[n]),
      );
    this.groups = { still: group(STILL), look: group(LOOK), moves: group(MOVES) };
    this.used = new Uint8Array(blocks);
    this.places = Array.from({ length: places }, () => ({ piece: null, blocks: [], tint: 1, still: false }));
    this.material = (material as THREE.NodeMaterial).clone();
    this.material.name = material.name;
    this.material.maskNode = crossfadeMask(attribute<'float'>('aFade', 'float'));
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'broken-pieces';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  private release(place: Place): void {
    for (const b of place.blocks) {
      this.used[b] = 0;
      this.data.position.fill(0, b * BLOCK * 3, (b + 1) * BLOCK * 3);
      this.groups.moves.add(b);
    }
    place.blocks = [];
  }

  private take(place: Place, piece: Piece, soot: number): boolean {
    const corners = piece.geometry.getAttribute('position').count;
    const need = Math.ceil(corners / BLOCK);
    for (let b = 0; b < this.used.length && place.blocks.length < need; b++)
      if (!this.used[b]) place.blocks.push(b);
    if (place.blocks.length < need) {
      place.blocks = [];
      return false;
    }
    for (const [k, b] of place.blocks.entries()) {
      this.used[b] = 1;
      for (const name of STILL) {
        const size = SIZES[name];
        const from = piece.geometry.getAttribute(name).array as Float32Array;
        this.data[name].set(from.subarray(k * BLOCK * size, (k + 1) * BLOCK * size), b * BLOCK * size);
      }
      // Soot is dull: no lamp finds the paint under it.
      if (soot < BURNT)
        for (let i = b * BLOCK * 4; i < (b + 1) * BLOCK * 4; i += 4) {
          this.data.aSurf[i + 1] = 0.92;
          this.data.aSurf[i + 2] = 0.1;
        }
      this.groups.still.add(b);
    }
    return true;
  }

  private paint({ blocks, piece }: Place, tint: number, fade: number): void {
    const from = piece?.geometry.getAttribute('color').array as Float32Array;
    const { color, aFade } = this.data;
    for (const [k, b] of blocks.entries()) {
      const count = Math.min(BLOCK * 3, from.length - k * BLOCK * 3);
      for (let i = 0; i < count; i++) color[b * BLOCK * 3 + i] = (from[k * BLOCK * 3 + i] as number) * tint;
      aFade.fill(fade, b * BLOCK, (b + 1) * BLOCK);
      this.groups.look.add(b);
    }
  }

  private move({ blocks, piece }: Place, scale: number): void {
    const shape = piece?.geometry;
    if (!shape) return;
    const [p, n] = [shape.getAttribute('position').array, shape.getAttribute('normal').array];
    const { position, normal } = this.data;
    const e = this.matrix.makeRotationFromQuaternion(this.turn).elements;
    const { x, y, z } = this.at;
    for (const [k, b] of blocks.entries()) {
      const start = k * BLOCK * 3;
      const to = b * BLOCK * 3;
      const count = Math.min(BLOCK * 3, p.length - start);
      for (let i = 0; i < count; i += 3) {
        const px = (p[start + i] as number) * scale;
        const py = (p[start + i + 1] as number) * scale;
        const pz = (p[start + i + 2] as number) * scale;
        position[to + i] = e[0] * px + e[4] * py + e[8] * pz + x;
        position[to + i + 1] = e[1] * px + e[5] * py + e[9] * pz + y;
        position[to + i + 2] = e[2] * px + e[6] * py + e[10] * pz + z;
        const nx = n[start + i] as number;
        const ny = n[start + i + 1] as number;
        const nz = n[start + i + 2] as number;
        normal[to + i] = e[0] * nx + e[4] * ny + e[8] * nz;
        normal[to + i + 1] = e[1] * nx + e[5] * ny + e[9] * nz;
        normal[to + i + 2] = e[2] * nx + e[6] * ny + e[10] * nz;
      }
      // A piece rarely fills its last block.
      position.fill(0, to + count, to + BLOCK * 3);
      this.groups.moves.add(b);
    }
  }

  /** `ahead`: seconds since the last step of the flight. */
  update(bodies: readonly Body[], ahead: number): void {
    const { at, turn } = this;
    // First give back, then take: a full buffer still has room for what is new.
    this.places.forEach((place, i) => {
      if (place.piece === bodies[i]?.piece) return;
      this.release(place);
      place.piece = null;
    });
    let changed = false;
    this.places.forEach((place, i) => {
      const b = bodies[i] as Body;
      if (!b.piece) return;
      if (!place.piece) {
        place.piece = b.piece;
        place.still = false;
        place.tint = b.soot;
        if (this.take(place, b.piece, b.soot)) this.paint(place, b.soot, 1);
      }
      if (!place.blocks.length) return;
      const lies = b.phase === 'resting' || b.phase === 'leaving';
      const dull = b.phase === 'resting' ? smooth(b.since) : 1;
      const tint = lies ? b.soot * (1 - (1 - DULL.to) * dull) : b.soot;
      if (b.phase === 'leaving') this.paint(place, tint, leaving(Math.min(1, b.since / LEAVES_FOR)));
      else if (tint !== place.tint) this.paint(place, tint, 1);
      place.tint = tint;
      if (b.phase === 'resting' && place.still) return;
      place.still = b.phase === 'resting';
      changed = true;
      at.copy(b.at);
      turn.copy(b.turn);
      if (b.phase === 'flying' && ahead > 0) {
        at.addScaledVector(b.speed, ahead);
        const { x, y, z } = b.spin;
        turn.premultiply(this.more.set((x * ahead) / 2, (y * ahead) / 2, (z * ahead) / 2, 1).normalize());
      }
      if (b.phase === 'leaving') at.y -= SINKS * Math.min(1, b.since / LEAVES_FOR);
      this.move(place, b.scale);
    });
    if (changed) {
      let last = 0;
      this.used.forEach((u, b) => {
        if (u) last = b;
      });
      this.mesh.geometry.setDrawRange(0, (last + 1) * BLOCK);
    }
    if (this.rehearsed < REHEARSALS) {
      this.rehearsed++;
      for (const group of Object.values(this.groups)) group.all();
    }
    this.groups.still.flush();
    this.groups.look.flush();
    this.groups.moves.flush();
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
