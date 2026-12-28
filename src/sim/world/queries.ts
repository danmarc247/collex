/** Hoisted Koota query references shared by hot simulation systems to avoid per-step query hashing. */
import { createQuery } from 'koota';
import {
  Body,
  Corpse,
  Decoy,
  Enemy,
  Facing,
  Health,
  Position,
  PrevPosition,
  Projectile,
  PropEntity,
  Velocity,
} from './traits';

export const Q_POS_PREV = createQuery(Position, PrevPosition);
export const Q_FACING = createQuery(Facing);
export const Q_CORPSE_POS = createQuery(Corpse, Position);
export const Q_DECOY = createQuery(Decoy);
export const Q_DECOY_POS = createQuery(Decoy, Position);
export const Q_ENEMY = createQuery(Enemy);
export const Q_ENEMY_HEALTH = createQuery(Enemy, Health);
export const Q_ENEMY_POS = createQuery(Enemy, Position);
export const Q_ENEMY_POS_BODY = createQuery(Enemy, Position, Body);
export const Q_ENEMY_POS_HEALTH = createQuery(Enemy, Position, Health);
export const Q_ENEMY_FULL = createQuery(Enemy, Position, Velocity, Body, Facing);
export const Q_PROJ = createQuery(Projectile);
export const Q_PROJ_POS = createQuery(Projectile, Position);
export const Q_PROJ_POS_VEL = createQuery(Projectile, Position, Velocity);
export const Q_PROP_POS = createQuery(PropEntity, Position);
export const Q_BODY_POS = createQuery(Body, Position);
