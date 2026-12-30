/** An operator of the outposts as a template: one geometry, its joints, its idle loop and its kind of work. */
import type * as THREE from 'three/webgpu';
import { createTemplateCache } from '../../../../engine/assets';
import { loadPerson, type PersonArm, type PersonJoint } from '../../actors/people/personFile';
import { loadSheet } from '../../actors/people/personMaps';
import { LIBRARY_FILE } from '../../actors/skin/library';
import type { FigureSkin } from '../../actors/skin/maps';
import { SKIN } from '../../actors/skin/surface';
import type { OperatorTask } from './operatorMotion';
import type { HubOperatorGlbId } from './stationModels';

export const OPERATOR_TASKS: Readonly<Record<HubOperatorGlbId, OperatorTask>> = {
  op_quartermaster: 'check',
  op_optics_tech: 'patch',
  op_telemetry_archivist: 'type',
  op_lamp_rigger: 'patch',
  op_records_clerk: 'stamp',
};

export interface OperatorTemplate {
  readonly task: OperatorTask;
  readonly geometry: THREE.BufferGeometry;
  readonly joints: readonly PersonJoint[];
  readonly arms: { readonly left: PersonArm; readonly right: PersonArm };
  /** The idle loop of the file. */
  readonly idle: THREE.AnimationClip;
  /** Its maps, for a body that has them. */
  readonly skin?: FigureSkin | null;
}

/** People in the deck suit: they have maps (`<id>_maps.webp`) and a version for tiers without detail (`far/<id>`). */
export const SUITED: ReadonlySet<HubOperatorGlbId> = new Set([
  'op_quartermaster',
  'op_optics_tech',
  'op_telemetry_archivist',
]);
type ModelId = HubOperatorGlbId | `far/${HubOperatorGlbId}`;

const mapsOf = (id: ModelId) => `assets/characters/${id}_maps.webp`;

/** What an outpost downloads for one operator. */
export function operatorFiles(id: HubOperatorGlbId, detail: boolean): readonly string[] {
  if (!SUITED.has(id)) return [`assets/characters/${id}.glb`];
  return detail
    ? [`assets/characters/${id}.glb`, mapsOf(id), LIBRARY_FILE]
    : [`assets/characters/far/${id}.glb`];
}

const load = createTemplateCache<ModelId, OperatorTemplate>(
  'operator',
  async (id) => {
    const { geometry, joints, arms, clips } = await loadPerson(id);
    const idle = clips.find((c) => c.name === 'Idle');
    if (!idle) {
      geometry.dispose();
      throw new Error(`${id} has no idle loop`);
    }
    // Without its maps a person is still there, in plain paint.
    const skin = geometry.hasAttribute(SKIN) ? await loadSheet(mapsOf(id), 1).catch(() => null) : null;
    const task = OPERATOR_TASKS[id.replace('far/', '') as HubOperatorGlbId];
    return { task, geometry, joints, arms, idle, skin };
  },
  ({ geometry, skin }) => ({ geometry, textures: skin ? [skin.normal, skin.mask] : [] }),
);

/** Loads and caches an operator. null when the file is missing or broken. */
export const loadHubOperatorTemplate = (
  id: HubOperatorGlbId,
  detail = true,
): Promise<OperatorTemplate | null> => load(detail || !SUITED.has(id) ? id : `far/${id}`);
