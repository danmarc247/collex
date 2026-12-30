/** The stance of each role that stands on two legs. The numbers: one file per role in roles/. */
import { hand } from './bodies/hand';
import { usher } from './bodies/usher';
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

/** Bodies whose build asks for a stance of their own (bodies/). */
const OF_KIT: Readonly<Record<string, StanceSheet>> = { foundry_hand: hand, gallery_usher: usher };
export const sheetOf = (role: StanceRole, kit: string | null | undefined): StanceSheet =>
  (kit && OF_KIT[kit]) || STANCES[role];
