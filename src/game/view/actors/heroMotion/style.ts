/** What a weapon asks of the body of K-04. */
import type { Course, Feet } from './course';
import type { Pose } from './pose';

export interface Hold {
  /** A gun points along the hand slot and is held by a handle; anything else is a shaft in the fist. */
  readonly gun: boolean;
  /** Metres from the right hand to the left one. */
  readonly apart: number;
}
export interface Style {
  readonly hold: Hold;
  readonly idle: Pose;
  readonly run: Pose;
  readonly dash: Pose;
  readonly hurt: Pose;
  readonly stands: Feet;
  readonly blows: readonly [Course, Course, Course];
}
