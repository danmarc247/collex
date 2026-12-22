/** Scorch marks that stay where a prop broke, for a few seconds. */
import { DECAL, type DecalBatch, decalSpec } from './decals';
import type { CosmeticRng } from './shared';

const MAX_PROP_SCUFFS = 64;
const PROP_SCUFF_LIFE_S = 16;

export type PropFxMaterial = 'wood' | 'metal' | 'electronic';

export const PROP_FX_MATERIAL: Record<string, PropFxMaterial> = {
  crate: 'wood',
  table: 'wood',
  chair: 'wood',
  office_chair: 'wood',
  plywood_flat: 'wood',
  locker: 'metal',
  cart: 'metal',
  cable_spool: 'metal',
  barrel_red: 'metal',
  barrel: 'metal',
  dumpster: 'metal',
  pipe: 'metal',
  scaffold: 'metal',
  ac_unit: 'metal',
  telescreen: 'electronic',
  terminal: 'electronic',
  floodlight_stand: 'electronic',
  camera_post: 'electronic',
  vending: 'electronic',
  booth: 'electronic',
};

interface PropScuff {
  active: boolean;
  x: number;
  z: number;
  angle: number;
  radius: number;
  color: number;
  t0: number;
}

export class PropScuffs {
  private readonly slots: PropScuff[] = [];
  private cursor = 0;
  private readonly decal = decalSpec();

  constructor() {
    for (let i = 0; i < MAX_PROP_SCUFFS; i++) {
      this.slots.push({
        active: false,
        x: 0,
        z: 0,
        angle: 0,
        radius: 0.7,
        color: 0x1c1c1e,
        t0: 0,
      });
    }
  }

  add(x: number, z: number, mat: PropFxMaterial, rng: CosmeticRng, time: number): void {
    const slot = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PROP_SCUFFS;
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.z = z;
    slot.angle = rng.next() * Math.PI * 2;
    slot.radius = 0.65 + rng.next() * 0.25;
    slot.color = mat === 'electronic' ? 0x13282a : mat === 'metal' ? 0x181a1e : 0x221d17;
    slot.t0 = time;
  }

  update(time: number, batch: DecalBatch): void {
    const d = this.decal;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s?.active) continue;
      const age = time - s.t0;
      if (age >= PROP_SCUFF_LIFE_S || age < -0.5) {
        s.active = false;
        continue;
      }
      const fade = 1 - Math.max(0, age) / PROP_SCUFF_LIFE_S;
      d.x = s.x;
      d.y = 0.022;
      d.z = s.z;
      d.angle = s.angle;
      d.sx = s.radius;
      d.sz = s.radius * 0.85;
      d.shape = DECAL.disk;
      d.color.setHex(s.color);
      d.alpha = 0.34 * fade;
      d.fill = 1;
      d.arc = Math.PI * 2;
      d.flash = 0;
      d.sides = 0;
      d.inner = 0.1;
      d.seed = 0;
      d.gain = 1;
      d.stripes = 0;
      batch.push(d);
    }
  }

  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s) s.active = false;
    }
    this.cursor = 0;
  }
}
