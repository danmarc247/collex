/**
 * Shared TSL typing helpers for the effect library in `src/engine/fx`.
 *
 * The TSL typings of r187 are precise per node class; effect helpers only need "some node that
 * behaves like a float / vec2 / vec3". These aliases keep helper signatures short and readable.
 */
import type { Node } from 'three/webgpu';

export type FloatNode = Node<'float'>;
export type Vec2Node = Node<'vec2'>;
export type Vec3Node = Node<'vec3'>;
export type Vec4Node = Node<'vec4'>;
export type BoolNode = Node<'bool'>;
