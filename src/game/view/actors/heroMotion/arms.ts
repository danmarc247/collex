/** How K-04 holds, carries and uses each weapon. The poses: table.ts (hammer), stick.ts, guns.ts. */
import type { WeaponClass } from '../../../../sim/items';
import { WEAPON_GRIP } from '../weapons';
import { RIFLE, SHOTGUN } from './guns';
import { STICK } from './stick';
import type { Style } from './style';
import { DASH, HAMMER, HURT, IDLE, RUN, STANDS } from './table';

export const STYLES: Readonly<Record<WeaponClass, Style>> = {
  halberd: {
    hold: { gun: false, apart: WEAPON_GRIP.halberd?.dist ?? 0.36 },
    idle: IDLE,
    run: RUN,
    dash: DASH,
    hurt: HURT,
    stands: STANDS,
    blows: HAMMER,
  },
  baton: STICK,
  proptool: STICK,
  rifle: RIFLE,
  shotgun: SHOTGUN,
};
