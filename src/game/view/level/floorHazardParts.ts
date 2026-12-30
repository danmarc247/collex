/**
 * Hardware of the floor hazards, built in Blender. Every builder returns one merged
 * geometry for an InstancedMesh; +x points along the jet or towards the other post.
 */
import type * as THREE from 'three/webgpu';
import { castKit } from './props/propBuilders';

/** Length of one grating or cable-channel segment, in metres. */
export const SEGMENT = 0.5;
/** Width the jet hardware is modelled for (twice the usual half width of a jet). */
export const JET_WIDTH = 1.3;
/** Height of the beam between two posts. */
export const WIRE_HEIGHT = 0.45;
/** Where a post's emitter ends, measured from the post's centre towards the other post. */
export const EMITTER_REACH = 0.2;

export function buildJetBlock(): THREE.BufferGeometry {
  return castKit('trap_JetBlock', 0);
}

export function buildGratingSegment(): THREE.BufferGeometry {
  return castKit('trap_GratingSegment', 0);
}

export function buildWirePost(): THREE.BufferGeometry {
  return castKit('trap_WirePost', 0);
}

export function buildChannelSegment(): THREE.BufferGeometry {
  return castKit('trap_ChannelSegment', 0);
}
