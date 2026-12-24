/**
 * Screen-space labels for the HTML HUD: floating numbers (hits, crits, hurt, pickups, Compliance
 * and Friction deltas) and loot labels over item drops near the focus. World positions are
 * projected with the scene camera every frame; ids are stable for the life of a label so the HUD
 * can pool its elements. Texts come from the string table (strings.ts).
 */
import * as THREE from 'three/webgpu';
import type { SimEvent } from '../../../sim/world/events';
import type { FloatTextEntry, LootLabelEntry } from '../../contracts';
import { compactLabel } from '../../lootFilter';
import type { DropVisual } from '../fx/drops';
import { floatText } from './strings';
import { FLOATS, LOOT_LABEL_HEIGHT, LOOT_LABEL_RANGE } from './tuning';

interface Live {
  id: number;
  x: number;
  y: number;
  z: number;
  t0: number;
  /** Small sideways drift in pixels so stacked numbers do not overlap. */
  drift: number;
  text: string;
  style: FloatTextEntry['style'];
}

const v = new THREE.Vector3();

export class Labels {
  private live: Live[] = [];
  private free: Live[] = [];
  private nextId = 1;
  private out: FloatTextEntry[] = [];
  private outPool: FloatTextEntry[] = [];
  private floatsScratch: FloatTextEntry[] = [];
  private lootOut: LootLabelEntry[] = [];
  private lootPool: LootLabelEntry[] = [];
  private lootScratch: LootLabelEntry[] = [];

  /** Adds labels for this frame's events. `where` gives the position for compliance deltas. */
  onEvents(events: readonly SimEvent[], time: number, player: { x: number; z: number; ok: boolean }): void {
    for (const e of events) {
      switch (e.type) {
        case 'hit':
          this.add(
            e.x,
            FLOATS.height,
            e.z,
            time,
            floatText.hit(e.amount),
            e.player ? 'hurt' : e.crit ? 'crit' : 'hit',
          );
          break;
        case 'pickup':
          this.add(
            e.x,
            FLOATS.height * 0.7,
            e.z,
            time,
            floatText.pickup(e.what, e.amount, e.item?.name ?? null),
            'pickup',
          );
          break;
        case 'compliance':
          if (player.ok && e.delta !== 0)
            this.add(
              player.x,
              FLOATS.height + 0.5,
              player.z,
              time,
              floatText.compliance(e.delta),
              'compliance',
            );
          break;
        case 'friction':
          if (player.ok && e.delta !== 0)
            this.add(player.x, FLOATS.height + 0.8, player.z, time, floatText.friction(e.delta), 'friction');
          break;
        case 'level':
          this.clear();
          break;
        default:
          break;
      }
    }
  }

  private add(
    x: number,
    y: number,
    z: number,
    t0: number,
    text: string,
    style: FloatTextEntry['style'],
  ): void {
    let l = this.free.pop();
    if (!l) {
      if (this.live.length >= FLOATS.max) l = this.live.shift();
      if (!l) l = { id: 0, x: 0, y: 0, z: 0, t0: 0, drift: 0, text: '', style: 'hit' };
    }
    l.id = this.nextId++;
    l.x = x;
    l.y = y;
    l.z = z;
    l.t0 = t0;
    l.drift = ((l.id * 37) % 21) - 10;
    l.text = text;
    l.style = style;
    this.live.push(l);
  }

  /** Recomputes screen positions; drops expired labels. */
  update(
    time: number,
    camera: THREE.Camera,
    width: number,
    height: number,
    items: readonly DropVisual[],
    focusX: number,
    focusZ: number,
    itemName: (id: number) => string,
  ): void {
    for (const f of this.out) this.outPool.push(f);
    this.out.length = 0;
    let i = 0;
    while (i < this.live.length) {
      const l = this.live[i] as Live;
      const age = time - l.t0;
      if (age > FLOATS.life || age < -1) {
        this.live.splice(i, 1);
        this.free.push(l);
        continue;
      }
      i++;
      v.set(l.x, l.y, l.z).project(camera);
      if (v.z > 1 || v.z < -1) continue;
      const f = this.outPool.pop() ?? {
        id: 0,
        x: 0,
        y: 0,
        text: '',
        style: 'hit' as FloatTextEntry['style'],
      };
      const k = Math.max(0, age) / FLOATS.life;
      f.id = l.id;
      f.x = (v.x * 0.5 + 0.5) * width + l.drift * k;
      f.y = (-v.y * 0.5 + 0.5) * height - FLOATS.rise * (1 - (1 - k) * (1 - k));
      f.text = l.text;
      f.style = l.style;
      this.out.push(f);
    }
    for (const l of this.lootOut) this.lootPool.push(l);
    this.lootOut.length = 0;
    const r2 = LOOT_LABEL_RANGE * LOOT_LABEL_RANGE;
    for (const d of items) {
      if ((d.x - focusX) ** 2 + (d.z - focusZ) ** 2 > r2) continue;
      v.set(d.x, d.y + LOOT_LABEL_HEIGHT, d.z).project(camera);
      if (v.z > 1 || v.z < -1) continue;
      const l = this.lootPool.pop() ?? { id: 0, x: 0, y: 0, name: '', tier: 0 };
      l.id = d.id;
      l.x = (v.x * 0.5 + 0.5) * width;
      l.y = (-v.y * 0.5 + 0.5) * height;
      l.name = d.compact ? compactLabel(itemName(d.id)) : itemName(d.id);
      l.tier = d.tier;
      this.lootOut.push(l);
    }
  }

  get liveCount(): number {
    return this.live.length;
  }

  floats(): FloatTextEntry[] {
    const out = this.floatsScratch;
    const src = this.out;
    const len = src.length;
    for (let i = 0; i < len; i++) out[i] = src[i] as FloatTextEntry;
    out.length = len;
    return out;
  }

  loot(): LootLabelEntry[] {
    const out = this.lootScratch;
    const src = this.lootOut;
    const len = src.length;
    for (let i = 0; i < len; i++) out[i] = src[i] as LootLabelEntry;
    out.length = len;
    return out;
  }

  clear(): void {
    while (this.live.length) this.free.push(this.live.pop() as Live);
  }
}
