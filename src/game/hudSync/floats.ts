/** Text that events leave behind: numbers and names floating over the scene, and spoken lines. */
import type { SimEvent } from '../../sim/events';
import type { CameraRig } from '../camera';
import type { Bark, FloatText } from '../hud/state';
import { noticeLine } from '../noticeLine';
import type { Project } from './project';
import { HUD_SYNC } from './tuning.data';
import type { Viewport } from './types';

interface LiveFloat extends FloatText {
  wx: number;
  wz: number;
  age: number;
}

const signed = (delta: number): string => `${delta > 0 ? '+' : ''}${Math.round(delta)}`;

export function createFloats(project: Project) {
  let nextId = 1;
  const floats: LiveFloat[] = [];
  /** What the HUD gets: the same array and objects every frame. */
  const shown: FloatText[] = [];
  let barks: Bark[] = [];

  const add = (wx: number, wz: number, text: string, style: FloatText['style']): void => {
    floats.push({ id: nextId++, x: 0, y: 0, text, style, wx, wz, age: 0 });
    if (floats.length > HUD_SYNC.maxFloats) floats.splice(0, floats.length - HUD_SYNC.maxFloats);
  };
  const bark = (speaker: string, line: string): void => {
    barks = [...barks, { id: nextId++, speaker, line }].slice(-HUD_SYNC.maxBarks);
  };

  return {
    shown,
    bark,
    barks: (): Bark[] => barks,
    /** Adds the text of this frame's events. Gains and losses of the run appear over the hero. */
    read(events: readonly SimEvent[], hero: { x: number; z: number }): void {
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (!e) continue;
        if (e.type === 'hit') {
          const style = e.player ? 'hurt' : e.crit ? 'crit' : 'hit';
          add(e.x, e.z, String(Math.max(1, Math.round(e.amount))), style);
        } else if (e.type === 'pickup') {
          add(e.x, e.z, e.item ? e.item.name : `+${e.amount} ${e.what}`, 'pickup');
        } else if (e.type === 'compliance' && Math.abs(e.delta) >= 1) {
          add(hero.x, hero.z, `${signed(e.delta)} ${e.reason}`, 'compliance');
        } else if (e.type === 'friction' && Math.abs(e.delta) >= 1) {
          add(hero.x, hero.z, `${signed(e.delta)} ${e.reason}`, 'friction');
        } else if (e.type === 'bark' || e.type === 'rarityUnlock') {
          bark(...noticeLine(e));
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
          const p = project(rig, f.wx, 1.9 + f.age * 1.2, f.wz, vp);
          f.x = p.x;
          f.y = p.y;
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
