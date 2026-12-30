/** The stance of each role that stands on two legs. The numbers: one file per role in roles/. */
import { blank, type Pose } from './pose';
import { enforcer } from './roles/enforcer';
import { heretic } from './roles/heretic';
import { runner } from './roles/runner';
import { standin } from './roles/standin';
import type { StanceSheet } from './sheet';

export type StanceRole = 'standin' | 'runner' | 'enforcer' | 'heretic';

/** The clip alone: lying, sitting, getting up. */
export const CLIP_ONLY: Pose = blank();

export const STANCES: Readonly<Record<StanceRole, StanceSheet>> = { standin, runner, enforcer, heretic };
