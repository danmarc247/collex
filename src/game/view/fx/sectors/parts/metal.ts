/** Colours and finishes of the hardware, the same as on the metal floor hazards of Sector II. */
import type { PartKit } from '../../../level/kit/partKit';
import { LAMP } from '../materials';

export const STEEL = 0x8a929b;
export const GUNMETAL = 0x4a515a;
export const BLACK = 0x0b0d10;
export const COPPER = 0xb4683a;
export const AMBER = 0xffb347;

export const brushed = { roughness: 0.38, metalness: 0.8 };
export const cast = { roughness: 0.62, metalness: 0.65 };
export const copper = { roughness: 0.35, metalness: 0.85 };
export const dark = { roughness: 0.9, metalness: 0.2 };
/** Lights up in the colour of the instance. */
export const lamp = { emissive: 1, roughness: 0.5, metalness: 0, fx: LAMP };

export function bolt(k: PartKit, x: number, y: number, z: number): void {
  k.cyl(0.022, 0.022, 0.016, x, y, z, STEEL, brushed, 6);
}
