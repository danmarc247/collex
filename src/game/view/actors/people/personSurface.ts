/**
 * The surface of the people of the Outposts: that of the minor enemies, where cloth marked in the file takes
 * the colour of the Sector and lamps take its light. Outpost-04 shows people as they are painted.
 */
import { attribute, clamp, color, luminance, max, mix, pow, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { inked } from '../../ink/hatch';
import { PIECE, pieceSurface } from '../pieceSurface';
import type { FigureSkin } from '../skin/maps';

type V = Node<'vec3'>;
type F = Node<'float'>;

export interface PersonColours {
  readonly jacket: number;
  readonly visor: number;
}

/** Brightness (linear) at which cloth shows exactly the colour of the Sector: paler coats stay paler. */
const MIDDLE = 0.11;

/** `line`: whether the contour is part of the geometry (`withContour`) or a drawing of its own. */
export function createPersonMaterial(
  colours?: PersonColours,
  line: 'inside' | 'apart' = 'apart',
  skin: FigureSkin | null = null,
): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial();
  material.name = 'person';
  let own = attribute<'vec3'>(PIECE.color, 'vec3') as unknown as V;
  if (colours) {
    // The fourth number of a person's finish is 1 on cloth that takes the colour of the Sector.
    const finish = attribute<'vec4'>(PIECE.finish, 'vec4') as unknown as Node<'vec4'>;
    const dye = finish.w as unknown as F;
    const lamp = clamp(finish.z, 0, 1) as F;
    // Outside of its corners a triangle may read a colour below black, and a power of that is no number.
    const depth = pow(max(luminance(own), 0).div(MIDDLE), 0.75) as unknown as F;
    own = mix(own, color(colours.jacket).mul(depth), dye) as unknown as V;
    own = mix(own, color(colours.visor), lamp) as unknown as V;
  }
  const {
    color: worn,
    light,
    roughness,
    metalness,
  } = pieceSurface(material, vec3(1) as unknown as V, own, skin);
  material.colorNode = worn;
  material.emissiveNode = light;
  material.roughnessNode = roughness;
  material.metalnessNode = metalness;
  inked(material, line);
  return material;
}
