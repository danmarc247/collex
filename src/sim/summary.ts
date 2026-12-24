import { BOSS_MILESTONE_IDS, createRarityPacingState } from './items/rarityPacing';
import { hashLevel } from './level';
import { round4 } from './math/rounding';
import type { Sim, SimSummary } from './sim';
import { summarizeAilments } from './systems/ailments';
import { must } from './systems/internal';
import { getSkillLoadout } from './systems/skills';
import { getPassiveSkillsState } from './systems/survivalPassives';
import {
  Clock,
  Drop,
  Enemy,
  Health,
  Inventory,
  Npc,
  PaintGrid,
  Player,
  Position,
  Projectile,
  Run,
} from './traits';

const hashes = new WeakMap<object, string>();

/** Plain-JSON state of the simulation, rounded to 1e-4, without timings. */
export function summarize(sim: Sim): SimSummary {
  const w = sim.world;
  const clock = w.get(Clock);
  const run = w.get(Run);
  const inv = w.get(Inventory);
  const paint = w.get(PaintGrid);
  let levelHash = hashes.get(sim.level);
  if (!levelHash) {
    levelHash = hashLevel(sim.level);
    hashes.set(sim.level, levelHash);
  }
  const pe = w.queryFirst(Player, Position, Health);
  let player: SimSummary['player'] = null;
  if (pe) {
    const p = pe.get(Position);
    const h = pe.get(Health);
    const P = pe.get(Player);
    if (p && h && P) {
      player = { x: round4(p.x), z: round4(p.z), hp: round4(h.hp), state: P.state, energy: round4(P.energy) };
    }
  }
  const pacing = sim.rarityPacing ?? createRarityPacingState();
  let enemies = 0;
  let awake = 0;
  for (const e of w.query(Enemy)) {
    enemies++;
    if (e.get(Enemy)?.awake) awake++;
  }
  let paintCells = 0;
  if (paint) for (const c of paint.cells) if (c !== 0) paintCells++;
  const npcs = w
    .query(Npc)
    .map((e) => ({ ...must(e.get(Npc)) }))
    .sort((a, b) => a.order - b.order);
  return {
    ...(npcs.length ? { npcs } : {}),
    seed: clock?.seed ?? 0,
    tick: clock?.tick ?? 0,
    scene: run?.scene ?? 'hub',
    depth: run?.depth ?? 0,
    flow: run?.flow ?? 'playing',
    levelHash,
    player,
    enemies,
    awake,
    drops: w.query(Drop).length,
    projectiles: w.query(Projectile).length,
    kills: run?.kills ?? 0,
    compliance: round4(run?.compliance ?? 0),
    friction: round4(run?.friction ?? 0),
    scrip: inv?.currencies.scrip ?? 0,
    items: inv?.items.length ?? 0,
    weapon: inv?.equipped.weapon?.base ?? null,
    paintCells,
    pity: { ...pacing.pity },
    bossMilestones: BOSS_MILESTONE_IDS.filter((id) => pacing.bossMilestones[id]),
  };
}

/** Keep the extra combat data and copying cost confined to debug snapshots. */
export function summarizeForHooks(sim: Sim) {
  const summary = summarize(sim);
  const player = summary.player && {
    ...summary.player,
    activeSkills: structuredClone(getSkillLoadout(sim)),
    ailments: summarizeAilments(sim),
    passives: structuredClone(getPassiveSkillsState(sim)),
  };
  return { ...summary, player };
}
