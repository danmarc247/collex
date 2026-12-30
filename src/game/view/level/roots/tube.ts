/** Collects round, bent shapes (hoses, tendons, ribs) as triangles with one colour and finish per ring. */
import * as THREE from 'three/webgpu';

export interface Skin {
  readonly color: THREE.Color;
  readonly rough: number;
  readonly metal: number;
}

export interface Ring {
  readonly at: THREE.Vector3;
  readonly radius: number;
  readonly skin: Skin;
}

const UP = new THREE.Vector3(0, 1, 0);

export class TubeBuilder {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly pbr: number[] = [];

  get triangles(): number {
    return this.position.length / 9;
  }

  /** A closed tube through the rings. */
  tube(rings: readonly Ring[], sides: number): void {
    if (rings.length < 2) return;
    const ahead = new THREE.Vector3();
    const side = new THREE.Vector3();
    const over = new THREE.Vector3();
    const rows = rings.map(({ at, radius, skin }, i) => {
      const before = rings[Math.max(0, i - 1)] as Ring;
      const after = rings[Math.min(rings.length - 1, i + 1)] as Ring;
      ahead.subVectors(after.at, before.at).normalize();
      // Carried along the tube, so that it does not twist where it turns upwards.
      if (i === 0) side.crossVectors(Math.abs(ahead.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP, ahead);
      side.addScaledVector(ahead, -side.dot(ahead)).normalize();
      over.crossVectors(ahead, side);
      return Array.from({ length: sides }, (_, k) => {
        const turn = (k / sides) * Math.PI * 2;
        const out = side.clone().multiplyScalar(Math.cos(turn)).addScaledVector(over, Math.sin(turn));
        return { at: out.clone().multiplyScalar(radius).add(at), out, skin };
      });
    });
    type Corner = (typeof rows)[number][number];
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let k = 0; k < sides; k++) {
        const next = (k + 1) % sides;
        const [a, b] = [rows[i]?.[k] as Corner, rows[i]?.[next] as Corner];
        const [c, d] = [rows[i + 1]?.[next] as Corner, rows[i + 1]?.[k] as Corner];
        // One finish per band, or two would run into each other.
        const { skin } = rings[i] as Ring;
        for (const v of [a, b, c, a, c, d]) this.push(v.at, v.out, skin);
      }
    }
    for (const [row, ring, turned] of [
      [rows[0], rings[0], true],
      [rows.at(-1), rings.at(-1), false],
    ] as const) {
      if (!row || !ring) continue;
      const other = (turned ? rings[1] : rings.at(-2)) as Ring;
      const out = new THREE.Vector3().subVectors(ring.at, other.at).normalize();
      for (let k = 1; k + 1 < sides; k++) {
        const fan = [row[0], row[k], row[k + 1]] as [Corner, Corner, Corner];
        for (const v of turned ? fan.toReversed() : fan) this.push(v.at, out, ring.skin);
      }
    }
  }

  private push(at: THREE.Vector3, out: THREE.Vector3, { color, rough, metal }: Skin): void {
    this.position.push(at.x, at.y, at.z);
    this.normal.push(out.x, out.y, out.z);
    this.color.push(color.r, color.g, color.b);
    this.pbr.push(rough, metal);
  }

  /** With the attributes of a landmark. */
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const corners = this.position.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(corners * 2), 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('aEmissive', new THREE.BufferAttribute(new Float32Array(corners * 3), 3));
    g.setAttribute('aPbr', new THREE.Float32BufferAttribute(this.pbr, 2));
    return g;
  }
}
