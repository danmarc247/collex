/**
 * Every model file that stands in the game as an enemy, a boss or an outpost figure, and what it is
 * checked against. The tests lint each file; the MODELS tab of the debug view shows each figure.
 */
import { CHARACTERS, type CharacterId } from '../../../engine/assets/manifest';
import { ACT2_ENEMY_ROSTER, KIND_SIZE } from '../../../sim/enemies';
import type { EnemyKind } from '../../../sim/level';
import { ENEMY_STATS } from '../../../sim/tuning';
import {
  type ENEMY_ANIM,
  EXTRA_ANIM,
  enemyClips,
  HOUND_STYLE,
  type SkinnedEnemy,
} from '../actors/anim-table';
import { BOSS_CLIPS } from '../actors/bossMotion';
import {
  type BossModelSpec,
  bossSpecForSector,
  bossSpecForTileset,
  drawnBossHeight,
} from '../actors/bossSpecs';
import { type GaitTable, KIT_GAIT, LEAN_GAIT } from '../actors/gait';
import { isLean, SECTOR_KITS } from '../actors/kits/table';
import type { AssetClass } from '../actors/modelBar';
import { ENEMY_MESH, PLAYER_HEIGHT } from '../actors/tuning';
import { SECTORS, type TilesetId } from '../level/tilesets';

type Body =
  | { readonly type: 'chassis'; readonly mesh: CharacterId; readonly kind: SkinnedEnemy | 'cast' }
  | {
      readonly type: 'kit';
      readonly id: string;
      readonly compact: boolean;
      readonly kind: EnemyKind;
      readonly zone: TilesetId;
    }
  | { readonly type: 'boss'; readonly spec: BossModelSpec }
  | { readonly type: 'operator' };

export interface ReviewModel {
  readonly id: string;
  /** Below `public/assets/`. */
  readonly file: string;
  readonly cls: AssetClass;
  readonly body: Body;
  /** Height in metres and chase speed in m/s, as in the game. 0 for those that stand still. */
  readonly height: number;
  readonly speed: number;
  /** null: it flies, stands still, or moves by the rules of the bosses. */
  readonly gait: GaitTable | null;
  readonly clips: readonly string[];
}

const HOUNDS: ReadonlySet<string> = new Set(['ferrofluid_hound', 'void_fracture_hound']);
/** Kits that hover: they have no legs and no clips. */
const FLYERS: ReadonlySet<string> = new Set([
  'astrolabe_arbiter',
  'drafting_drone',
  'monochrome_auditor',
  'noir_drone',
  'prism_caster',
  'sodium_arc_drone',
  'synaptic_weaver',
]);

const figures: ReviewModel[] = (['standin', 'runner', 'enforcer', 'heretic'] as const).map((kind) => ({
  id: kind,
  file: CHARACTERS[ENEMY_MESH[kind]].file,
  cls: kind === 'enforcer' ? 'heavy' : 'grunt',
  body: { type: 'chassis', mesh: ENEMY_MESH[kind], kind },
  height: PLAYER_HEIGHT * KIND_SIZE[kind],
  speed: ENEMY_STATS[kind].speed,
  gait: LEAN_GAIT,
  clips: [...enemyClips(kind)],
}));

const outpost: ReviewModel[] = (['actor'] as const).map((mesh) => ({
  id: mesh,
  file: CHARACTERS[mesh].file,
  cls: 'npc',
  body: { type: 'chassis', mesh, kind: 'cast' },
  height: PLAYER_HEIGHT,
  speed: 0,
  gait: null,
  clips: [...new Set(Object.values(EXTRA_ANIM))],
}));

function kitModels(compact = false): ReviewModel[] {
  const out = new Map<string, ReviewModel>();
  for (const { sector, zones } of SECTORS) {
    const kits = Object.entries(SECTOR_KITS[sector as keyof typeof SECTOR_KITS] ?? {});
    for (const [kind, id] of kits as [EnemyKind, string][]) {
      const zone = zones[0];
      if (!zone || out.has(id)) continue;
      const hound = HOUNDS.has(id);
      const flies = FLYERS.has(id);
      const own = ACT2_ENEMY_ROSTER[id as keyof typeof ACT2_ENEMY_ROSTER] as { speed: number } | undefined;
      const { set, death } = HOUND_STYLE;
      const houndClips = [...set.asleep, set.idle, ...set.attack, set.stagger, set.wake, death];
      out.set(id, {
        id: compact ? `${id}_low` : id,
        file: `assets/enemies/${compact ? 'crowd' : 'parts'}/${id}.glb`,
        cls: isLean(id) ? 'figure' : 'parts',
        body: { type: 'kit', id, compact, kind, zone },
        height: PLAYER_HEIGHT * KIND_SIZE[kind],
        speed: own?.speed ?? ENEMY_STATS[kind].speed,
        gait: flies ? null : hound ? HOUND_STYLE.gait : isLean(id) ? LEAN_GAIT : KIT_GAIT,
        clips: flies
          ? []
          : hound
            ? [...houndClips, ...HOUND_STYLE.gait.gaits.map((g) => g.clip)]
            : [...enemyClips(kind as keyof typeof ENEMY_ANIM)],
      });
    }
  }
  return [...out.values()];
}

const bosses: ReviewModel[] = [
  ...([1, 2, 3, 4, 5] as const).map(bossSpecForSector),
  bossSpecForTileset('wet_room_finale'),
].map((spec) => ({
  id: spec.id,
  file: spec.glbPath.replace('public/', ''),
  cls: 'boss',
  body: { type: 'boss', spec },
  height: drawnBossHeight(spec, false),
  speed: ENEMY_STATS.understudy.speed,
  gait: null,
  clips: BOSS_CLIPS,
}));

const operators: ReviewModel[] = ['op_quartermaster', 'op_optics_tech', 'op_telemetry_archivist'].map(
  (id) => ({
    id,
    file: `assets/characters/${id}.glb`,
    cls: 'npc',
    body: { type: 'operator' },
    height: PLAYER_HEIGHT,
    speed: 0,
    gait: null,
    clips: [],
  }),
);

export const REVIEW_MODELS: readonly ReviewModel[] = [
  ...figures,
  ...kitModels(),
  ...kitModels(true),
  ...bosses,
  ...operators,
  ...outpost,
];
