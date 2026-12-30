/** An operator of the outposts as a template: one geometry, its joints, its idle loop and its kind of work. */
import type * as THREE from 'three/webgpu';
import { createTemplateCache } from '../../../../engine/assets';
import { loadPerson, type PersonArm, type PersonJoint } from '../../actors/people/personFile';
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
}

/** Loads and caches an operator. null when the file is missing or broken. */
export const loadHubOperatorTemplate = createTemplateCache<HubOperatorGlbId, OperatorTemplate>(
  'operator',
  async (id) => {
    const { geometry, joints, arms, clips } = await loadPerson(id);
    const idle = clips.find((c) => c.name === 'Idle');
    if (!idle) {
      geometry.dispose();
      throw new Error(`${id} has no idle loop`);
    }
    return { task: OPERATOR_TASKS[id], geometry, joints, arms, idle };
  },
  ({ geometry }) => ({ geometry, textures: [] }),
);
