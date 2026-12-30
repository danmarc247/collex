/**
 * All rigid parts of a kind of figure in one drawing.
 *
 * The parts are joined into one geometry. Every vertex knows its joint, and a small table (a float
 * texture, one row per figure, four texels per joint) holds the place and the colour of each joint.
 * A crowd of one kind therefore costs one draw call and one for its shadow, however many parts it
 * has. A joint without an entry shrinks to a point: a cloaked plate, or a crest the figure lacks.
 * The fourth value of the colour is 0 without an entry, else 1 plus the light of a hit (0 to 1) plus
 * twice the sum of the ailment flags.
 */
import {
  attribute,
  cross,
  dot,
  Fn,
  floor,
  instanceIndex,
  int,
  ivec2,
  mix,
  normalLocal,
  positionGeometry,
  reference,
  select,
  sign,
  textureLoad,
  uniformTexture,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ailmentFlags, ailmentSurface } from './ailmentSurface';
import type { Finish } from './finish';
import { HIT_FLASH } from './hitFlash';
import { hitLight, hitSurface, whiteHit } from './hitTone';
import { press } from './patina';
import { PIECE, pieceSurface } from './pieceSurface';

export interface Joint {
  readonly key: string;
  readonly geometry: THREE.BufferGeometry;
  readonly finish: Finish;
  /** How many of it one figure has. */
  readonly copies: number;
  readonly castShadow: boolean;
}

const FINISH: Readonly<Record<Finish, number>> = { dark: 0, plate: 1, optic: 2 };
/** Texels of one joint: three rows of its matrix, then its colour. */
const TEXELS = 4;
/** Initial DataTexture row capacity; grows dynamically (doubling up to `maxCapacity`) on demand. */
const INITIAL_ROWS = 16;

/** Whether the pieces carry their own finish (pieceSurface.ts). Then `finishes` says nothing about them. */
const pieced = (joints: readonly Joint[]) => joints.every((j) => j.geometry.hasAttribute(PIECE.finish));

/** Joins the geometries. The attribute `joint` holds: number of the joint, finish, casts a shadow. */
function joined(joints: readonly Joint[]): THREE.InstancedBufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const cavity: number[] = [];
  const color: number[] = [];
  const surface: number[] = [];
  const own = pieced(joints);
  const joint: number[] = [];
  const index: number[] = [];
  let slot = 0;
  for (const { geometry, finish, copies, castShadow } of joints) {
    const p = geometry.getAttribute('position');
    const n = geometry.getAttribute('normal');
    const ao = geometry.getAttribute('cavity');
    const rgb = geometry.getAttribute(PIECE.color);
    const pbr = geometry.getAttribute(PIECE.finish);
    for (let c = 0; c < copies; c++, slot++) {
      const first = position.length / 3;
      for (let i = 0; i < p.count; i++) {
        position.push(p.getX(i), p.getY(i), p.getZ(i));
        normal.push(n.getX(i), n.getY(i), n.getZ(i));
        if (own) {
          color.push(rgb.getX(i), rgb.getY(i), rgb.getZ(i));
          surface.push(pbr.getX(i), pbr.getY(i), pbr.getZ(i));
        } else cavity.push(ao?.getX(i) ?? 1);
        joint.push(slot, FINISH[finish], castShadow ? 1 : 0);
      }
      const corners = geometry.index?.count ?? p.count;
      for (let i = 0; i < corners; i++) index.push(first + (geometry.index?.getX(i) ?? i));
    }
  }
  const out = new THREE.InstancedBufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  if (own) {
    out.setAttribute(PIECE.color, new THREE.Float32BufferAttribute(color, 3));
    out.setAttribute(PIECE.finish, new THREE.Float32BufferAttribute(surface, 3));
  } else out.setAttribute('cavity', new THREE.Float32BufferAttribute(cavity, 1));
  out.setAttribute('joint', new THREE.Float32BufferAttribute(joint, 3));
  out.setIndex(index);
  return out;
}

/**
 * One material for a whole body: pieces with their own finish, or the three finishes of the older bodies.
 * It follows `finishes`, which are never drawn themselves.
 */
function createMaterial(
  tableNode: ReturnType<typeof uniformTexture>,
  painted: boolean,
  own: boolean,
  finishes: Readonly<Record<Finish, THREE.MeshStandardNodeMaterial>>,
): THREE.MeshStandardNodeMaterial {
  const joint = attribute<'vec3'>('joint', 'vec3');
  const texel = (i: number) =>
    textureLoad(tableNode, ivec2(int(joint.x).mul(TEXELS).add(i), int(instanceIndex)));
  const [x, y, z] = [texel(0), texel(1), texel(2)];
  const at = vec4(positionGeometry, 1);
  const place = vec3(dot(x, at), dot(y, at), dot(z, at));
  // Inverse transpose of the matrix, up to a positive factor.
  const [yz, zx, xy] = [cross(y.xyz, z.xyz), cross(z.xyz, x.xyz), cross(x.xyz, y.xyz)];
  const turned = vec3(dot(yz, normalLocal), dot(zx, normalLocal), dot(xy, normalLocal));

  const m = new THREE.MeshStandardNodeMaterial();
  m.name = 'figure_jointed';
  m.positionNode = Fn(() => {
    normalLocal.assign(turned.mul(sign(dot(x.xyz, yz))).normalize());
    return place;
  })();
  m.castShadowPositionNode = place.mul(joint.z);

  const finish = varying(joint.y);
  const t3 = texel(3);
  const tint = varying(t3.xyz);
  const extra = t3.w.sub(1).max(0);
  const ailments = floor(extra.div(2));
  const struck = varying(extra.sub(ailments.mul(2)));
  // The joints are shifted against each other, so a pattern does not repeat on both arms.
  const around = varying(positionGeometry.x.add(positionGeometry.z.mul(0.7)).add(joint.x.mul(0.13)));
  const body = ailmentSurface(varying(ailmentFlags(ailments)), around, varying(place.y));
  const mask = whiteHit(struck);
  const flash = hitLight(vec3(...HIT_FLASH.color), struck);
  if (own) {
    const piece = pieceSurface(m, tint);
    m.colorNode = hitSurface(body.tint(piece.color), struck, 0);
    m.emissiveNode = piece.light.mul(mask.oneMinus()).add(flash).add(body.light);
    m.roughnessNode = mix(piece.roughness, 0.4, body.ice);
    m.metalnessNode = mix(piece.metalness, 0, body.ice.max(mask));
    return m;
  }
  const optic = finish.greaterThan(1.5);
  const plate = finish.greaterThan(0.5);
  const value = (name: 'roughness' | 'metalness') => {
    const of = (f: Finish) => reference(name, 'float', finishes[f]);
    return select(optic, of('optic'), select(plate, of('plate'), of('dark')));
  };
  const light = (name: 'color' | 'emissive', f: Finish) => reference(name, 'color', finishes[f]);
  const base = select(
    optic,
    light('color', 'optic'),
    select(plate, light('color', 'plate'), light('color', 'dark')),
  );
  const wear = painted ? press(m, positionGeometry, 2.7) : null;
  const shell = tint.mul(base).mul(attribute<'float'>('cavity', 'float'));
  m.colorNode = hitSurface(body.tint(wear ? wear.apply(shell, 0.58) : shell), struck, 0);
  // `select` has no type that covers both a colour and a vector.
  const glow = select(
    optic,
    tint.mul(OPTIC_GLOW),
    select(plate, light('emissive', 'plate'), light('emissive', 'dark')),
  ) as unknown as ReturnType<typeof vec3>;
  m.emissiveNode = glow.mul(mask.oneMinus()).add(flash).add(body.light);
  m.roughnessNode = mix(value('roughness'), 0.4, body.ice);
  m.metalnessNode = mix(value('metalness'), 0, body.ice.max(mask));
  return m;
}

/** Light of a glowing part, as a multiple of its colour. */
export const OPTIC_GLOW = 1.6;

export class JointedBatch {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshStandardNodeMaterial>;
  private readonly slots = new Map<string, { readonly first: number; readonly copies: number }>();
  private readonly maxCapacity: number;
  private readonly slotCount: number;
  private readonly texWidth: number;
  private readonly width: number;
  private readonly taken: Uint8Array;
  private readonly tableNode: ReturnType<typeof uniformTexture>;
  private table: THREE.DataTexture;
  private data: Float32Array;
  private occupied: Uint8Array;
  private rowCapacity: number;
  private tableGeneration = 1;
  private figures = 0;
  private prevFigures = 0;
  private openFigure = -1;
  private dirty = false;
  private shadowCount = 0;
  private readonly casts: boolean;
  /** Light of a hit and ailments of the figure that is open, as one number of the table. */
  private extra = 0;

  constructor(
    key: string,
    joints: readonly Joint[],
    finishes: Readonly<Record<Finish, THREE.MeshStandardNodeMaterial>>,
    capacity: number,
  ) {
    this.maxCapacity = Math.max(1, capacity);
    let slots = 0;
    for (const j of joints) {
      this.slots.set(j.key, { first: slots, copies: j.copies });
      slots += j.copies;
    }
    this.slotCount = slots;
    this.taken = new Uint8Array(slots);
    this.texWidth = slots * TEXELS;
    this.width = this.texWidth * 4;
    this.rowCapacity = Math.min(this.maxCapacity, INITIAL_ROWS);
    this.data = new Float32Array(this.width * this.rowCapacity);
    this.occupied = new Uint8Array(this.slotCount * this.rowCapacity);
    this.table = new THREE.DataTexture(
      this.data,
      this.texWidth,
      this.rowCapacity,
      THREE.RGBAFormat,
      THREE.FloatType,
    );
    this.table.needsUpdate = true;
    this.tableNode = uniformTexture(this.table);
    this.mesh = new THREE.Mesh(
      joined(joints),
      createMaterial(
        this.tableNode,
        joints.some((j) => j.geometry.hasAttribute('cavity') || j.geometry.hasAttribute('pbr')),
        pieced(joints),
        finishes,
      ),
    );
    this.mesh.name = `figures_${key}`;
    this.mesh.userData.batch = this;
    // Figures are culled one by one by the caller.
    this.mesh.frustumCulled = false;
    this.casts = joints.some((j) => j.castShadow);
    // Crowd figures arrive nearest first. The shadow pass needs only the eligible prefix.
    this.mesh.onBeforeShadow = () => {
      this.mesh.geometry.instanceCount = Math.max(1, this.shadowCount);
    };
    this.mesh.onAfterShadow = () => {
      this.mesh.geometry.instanceCount = Math.max(1, this.figures);
    };
    this.begin();
    this.end();
  }

  get keys(): string[] {
    return [...this.slots.keys()];
  }

  /** Figures drawn this frame. */
  get count(): number {
    return this.figures;
  }

  /** Allocated DataTexture row capacity (starts tight at <= 16 and grows dynamically up to max). */
  get rows(): number {
    return this.rowCapacity;
  }

  /** Underlying joint transform DataTexture (swapped cleanly when `rows` grows). */
  get tableTexture(): THREE.DataTexture {
    return this.table;
  }

  begin(): void {
    this.figures = 0;
    this.shadowCount = 0;
    this.openFigure = -1;
    this.dirty = false;
  }

  private grow(minRows: number): void {
    let nextRows = this.rowCapacity;
    while (nextRows < minRows && nextRows < this.maxCapacity) {
      nextRows = Math.min(this.maxCapacity, nextRows * 2);
    }
    if (nextRows <= this.rowCapacity) return;
    const nextData = new Float32Array(this.width * nextRows);
    nextData.set(this.data);
    const nextOccupied = new Uint8Array(this.slotCount * nextRows);
    nextOccupied.set(this.occupied);
    const prevTable = this.table;
    const nextTable = new THREE.DataTexture(
      nextData,
      this.texWidth,
      nextRows,
      THREE.RGBAFormat,
      THREE.FloatType,
    );
    // Ensure a distinct generation even if `prevTable` was not yet registered with the backend.
    this.tableGeneration++;
    for (let i = 0; i < this.tableGeneration; i++) nextTable.needsUpdate = true;
    this.data = nextData;
    this.occupied = nextOccupied;
    this.rowCapacity = nextRows;
    this.table = nextTable;
    this.tableNode.value = nextTable;
    this.dirty = true;
    prevTable.dispose();
  }

  /** Clears any previously occupied slots that were omitted from the currently open figure row. */
  private finalizeOpenFigure(): void {
    if (this.openFigure < 0) return;
    const f = this.openFigure;
    this.openFigure = -1;
    const rowSlotBase = f * this.slotCount;
    const rowDataBase = f * this.width;
    const slotFloats = TEXELS * 4;
    for (let s = 0; s < this.slotCount; s++) {
      if (this.taken[s]) {
        this.occupied[rowSlotBase + s] = 1;
      } else if (this.occupied[rowSlotBase + s]) {
        this.occupied[rowSlotBase + s] = 0;
        const o = rowDataBase + s * slotFloats;
        this.data.fill(0, o, o + slotFloats);
        this.dirty = true;
      }
    }
  }

  /**
   * Starts the next figure, still without parts, with the light `lit` (0 to 1) of a hit on it and the
   * sum of its ailment flags.
   * Returns false when there is no room for it.
   */
  open(lit = 0, ailments = 0, casts = true): boolean {
    this.finalizeOpenFigure();
    if (this.figures >= this.maxCapacity) return false;
    if (this.figures >= this.rowCapacity) this.grow(this.figures + 1);
    if (casts) this.shadowCount = this.figures + 1;
    this.extra = lit + ailments * 2;
    this.openFigure = this.figures++;
    this.taken.fill(0);
    return true;
  }

  /** Looks up the pre-allocated slot range for `key` so callers can cache it across frames. */
  slotOf(key: string): { readonly first: number; readonly copies: number } | undefined {
    return this.slots.get(key);
  }

  /** Places a part using a pre-resolved slot range (zero Map lookups on the hot loop). */
  placeSlot(slotFirst: number, slotCopies: number, at: THREE.Matrix4, color: THREE.Color | null): void {
    if (this.openFigure < 0) return;
    let slot = slotFirst;
    const limit = slotFirst + slotCopies;
    while (slot < limit && this.taken[slot]) slot++;
    if (slot === limit) return;
    this.taken[slot] = 1;
    const d = this.data;
    const e = at.elements;
    const o = this.openFigure * this.width + slot * TEXELS * 4;
    let changed = false;
    for (let row = 0; row < 3; row++) {
      const rOff = o + row * 4;
      for (let col = 0; col < 4; col++) {
        const v = Math.fround(e[col * 4 + row] as number);
        if (d[rOff + col] !== v) {
          d[rOff + col] = v;
          changed = true;
        }
      }
    }
    const r = Math.fround(color?.r ?? 1);
    const g = Math.fround(color?.g ?? 1);
    const b = Math.fround(color?.b ?? 1);
    const w = Math.fround(1 + this.extra);
    if (d[o + 12] !== r) {
      d[o + 12] = r;
      changed = true;
    }
    if (d[o + 13] !== g) {
      d[o + 13] = g;
      changed = true;
    }
    if (d[o + 14] !== b) {
      d[o + 14] = b;
      changed = true;
    }
    if (d[o + 15] !== w) {
      d[o + 15] = w;
      changed = true;
    }
    if (changed) this.dirty = true;
  }

  /** Places a part of the figure that was opened last. */
  place(key: string, at: THREE.Matrix4, color: THREE.Color | null): void {
    const s = this.slots.get(key);
    if (!s) return;
    this.placeSlot(s.first, s.copies, at, color);
  }

  /** The number of parts `key` drawn this frame. */
  drawn(key: string): number {
    let n = 0;
    for (let f = 0; f < this.figures; f++) n += this.matrices(key, f).length;
    return n;
  }

  /** Light of a hit on the parts `key` of a figure, for tests and debugging. */
  light(key: string, figure = 0): number {
    return this.extraOf(key, figure) % 2;
  }

  /** Sum of the ailment flags on the parts `key` of a figure, for tests and debugging. */
  ailments(key: string, figure = 0): number {
    return Math.floor(this.extraOf(key, figure) / 2);
  }

  private extraOf(key: string, figure: number): number {
    const s = this.slots.get(key);
    if (!s || figure >= this.figures) return 0;
    if (figure === this.openFigure && !this.taken[s.first]) return 0;
    return Math.max(0, (this.data[figure * this.width + s.first * TEXELS * 4 + 15] as number) - 1);
  }

  /** Where the parts `key` of a figure are, for tests and debugging. */
  matrices(key: string, figure = 0): THREE.Matrix4[] {
    const s = this.slots.get(key);
    const found: THREE.Matrix4[] = [];
    for (let slot = s?.first ?? 0; s && slot < s.first + s.copies; slot++) {
      if (figure === this.openFigure && !this.taken[slot]) continue;
      const o = figure * this.width + slot * TEXELS * 4;
      if (this.data[o + 15] === 0) continue;
      const m = [...this.data.subarray(o, o + 12), 0, 0, 0, 1];
      found.push(new THREE.Matrix4().fromArray(m).transpose());
    }
    return found;
  }

  end(): void {
    this.finalizeOpenFigure();
    // Clear tail rows left over when fewer figures are drawn than last frame so stale joints never ghost.
    const slotFloats = TEXELS * 4;
    for (let f = this.figures; f < this.prevFigures; f++) {
      const rowSlotBase = f * this.slotCount;
      const rowDataBase = f * this.width;
      for (let s = 0; s < this.slotCount; s++) {
        if (this.occupied[rowSlotBase + s]) {
          this.occupied[rowSlotBase + s] = 0;
          const o = rowDataBase + s * slotFloats;
          this.data.fill(0, o, o + slotFloats);
          this.dirty = true;
        }
      }
    }
    if (this.figures !== this.prevFigures) this.dirty = true;
    this.mesh.visible = this.figures > 0;
    this.mesh.castShadow = this.casts && (this.figures === 0 || this.shadowCount > 0);
    // Never 0: the loading warm-up shows the mesh and must find something to compile.
    this.mesh.geometry.instanceCount = Math.max(1, this.figures);
    if (this.dirty) this.table.needsUpdate = true;
    this.dirty = false;
    this.prevFigures = this.figures;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.table.dispose();
  }
}
