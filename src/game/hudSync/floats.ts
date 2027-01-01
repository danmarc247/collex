/** Text that events leave behind: numbers and names floating over the scene, and spoken lines. */
import type { SimEvent } from '../../sim/world/events';
import type { CameraRig } from '../camera';
import type { Bark, FloatText } from '../contracts/hudState';
import { energyText, meterText, pickupText } from './floatWords';
import { noticeLine } from './noticeLine';
import type { Project } from './project';
import { HUD_SYNC } from './tuning.data';
import type { Viewport } from './types';

interface LiveFloat extends FloatText {
  wx: number;
  wz: number;
  age: number;
  pickup?: 'scrip' | 'stim';
  amount?: number;
}

export function createFloats(project: Project) {
  let nextId = 1;
  const floats: LiveFloat[] = [];
  /** What the HUD gets: the same array and objects every frame. */
  const shown: FloatText[] = [];
  let barks: Bark[] = [];

  const add = (wx: number, wz: number, text: string, style: FloatText['style']): LiveFloat => {
    const f: LiveFloat = { id: nextId++, x: 0, y: 0, text, style, wx, wz, age: 0 };
    floats.push(f);
    if (floats.length > HUD_SYNC.maxFloats) floats.splice(0, floats.length - HUD_SYNC.maxFloats);
    return f;
  };
  const bark = (speaker: string, line: string): void => {
    barks = [...barks, { id: nextId++, speaker, line }].slice(-HUD_SYNC.maxBarks);
  };

  return {
    shown,
    bark,
    barks: (): Bark[] => barks,
    /** Adds the text of this frame's events. Gains and losses of the run appear over the hero. */
    read(events: readonly SimEvent[], hero: { x: number; z: number }, tilesetId?: string): void {
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (!e) continue;
        if (e.type === 'pickup') {
          if (!e.item && (e.what === 'scrip' || e.what === 'stim')) {
            // Vacuum pickups can arrive across several steps of one kill burst.
            const f = floats.find((v) => v.pickup === e.what) ?? add(e.x, e.z, '', 'pickup');
            f.pickup = e.what;
            f.amount = (f.amount ?? 0) + e.amount;
            f.text = pickupText(e.what, f.amount);
            f.age = 0;
          } else add(e.x, e.z, e.item ? e.item.name : pickupText(e.what, e.amount), 'pickup');
        } else if (e.type === 'compliance' && e.reason !== 'decay' && Math.abs(e.delta) >= 1) {
          add(hero.x, hero.z, meterText('Rating', e.delta, e.reason), 'compliance');
        } else if (e.type === 'friction' && Math.abs(e.delta) >= 1) {
          add(hero.x, hero.z, meterText('Entropy', e.delta, e.reason), 'friction');
        } else if (e.type === 'preciseDodge') {
          add(hero.x, hero.z, energyText(e.energy), 'pickup');
        } else if (e.type === 'bark' || e.type === 'rarityUnlock' || e.type === 'zoneFinds') {
          bark(...noticeLine(e, tilesetId));
        } else if (e.type === 'level') {
          floats.length = 0;
        }
      }
    },
    /** Ages the texts, drops the old ones and places the rest on the canvas. */
    advance(rig: CameraRig, vp: Viewport, dt: number): void {
      let kept = 0;
      for (let i = 0; i < floats.length; i++) {
        const f = floats[i];
        if (!f) continue;
        f.age += dt;
        if (f.age < HUD_SYNC.floatLifetime) {
          if (f.pickup) {
            // Keep the two totals beside the action, away from damage numbers over targets.
            f.x = Math.min(vp.w - 130, vp.w / 2 + 96);
            f.y = vp.h / 2 + (f.pickup === 'stim' ? 18 : -10);
          } else {
            const p = project(rig, f.wx, 1.9 + f.age * 1.2, f.wz, vp);
            f.x = p.x;
            f.y = p.y;
          }
          floats[kept] = f;
          const out = shown[kept];
          if (!out) {
            shown[kept] = { id: f.id, x: f.x, y: f.y, text: f.text, style: f.style };
          } else {
            out.id = f.id;
            out.x = f.x;
            out.y = f.y;
            out.text = f.text;
            out.style = f.style;
          }
          kept++;
        }
      }
      floats.length = kept;
      shown.length = kept;
    },
    reset(): void {
      floats.length = 0;
      shown.length = 0;
    },
  };
}
