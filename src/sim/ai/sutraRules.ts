/**
 * Declarative Tactical AI & Game-Rule Engine powered by `@yantra-core/sutra`.
 *
 * Pure headless `src/sim/` rule tree: evaluates enemy role, distance, HP ratio, pack density,
 * and elite/boss state into deterministic tactical intents (`strike`, `flank`, `kite`, `retreat`,
 * `rally_pack`, `boss_surge`, `advance`) with zero DOM or Three.js coupling.
 */

import { createSutra } from '@yantra-core/sutra';
import { markUsed } from '../core';
import type { EnemyKind } from '../level';
import type { TacticalIntent } from '../world/traits';

export interface TacticalContext {
  readonly kind: EnemyKind;
  readonly elite: boolean;
  readonly dist: number;
  readonly attackRange: number;
  readonly hpRatio: number;
  readonly nearbyAllies: number;
  readonly alerted: boolean;
  /** True when this enemy's pack has an elite in rally_pack (live tactics stage fills it). */
  readonly packRally?: boolean;
  intent: TacticalIntent;
}

function buildTacticalTree() {
  const rules = createSutra();

  rules.addCondition('isBossLowHp', (d) => d.kind === 'understudy' && (d.hpRatio as number) <= 0.45);
  rules.addCondition('inStrikeRange', (d) => (d.dist as number) <= (d.attackRange as number) * 1.05);
  rules.addCondition(
    'isRangedTooClose',
    (d) =>
      (d.kind === 'heretic' || d.kind === 'drone') && (d.dist as number) < (d.attackRange as number) * 0.52,
  );
  rules.addCondition(
    'shouldFlank',
    (d) =>
      (d.kind === 'runner' || d.kind === 'standin') &&
      (d.nearbyAllies as number) >= 3 &&
      (d.dist as number) < 6.5 &&
      (d.dist as number) > (d.attackRange as number) * 1.1,
  );
  rules.addCondition(
    'shouldRallyPack',
    (d) => Boolean(d.elite) && d.kind !== 'understudy' && !(d.alerted as boolean) && (d.dist as number) < 11,
  );
  rules.addCondition(
    'isCriticallyWoundedSupport',
    (d) => d.kind === 'heretic' && !d.elite && (d.hpRatio as number) < 0.28 && (d.dist as number) < 7.5,
  );

  rules.addCondition('shouldJoinRally', (d) => !d.elite && Boolean(d.packRally) && d.kind !== 'understudy');

  rules.on('boss_surge', (_d, _n, gs) => {
    (gs as { intent: TacticalIntent }).intent = 'boss_surge';
  });
  rules.on('rally_pack', (_d, _n, gs) => {
    (gs as { intent: TacticalIntent }).intent = 'rally_pack';
  });
  rules.on('retreat', (_d, _n, gs) => {
    (gs as { intent: TacticalIntent }).intent = 'retreat';
  });
  rules.on('kite', (_d, _n, gs) => {
    (gs as { intent: TacticalIntent }).intent = 'kite';
  });
  rules.on('strike', (_d, _n, gs) => {
    (gs as { intent: TacticalIntent }).intent = 'strike';
  });
  rules.on('flank', (_d, _n, gs) => {
    (gs as { intent: TacticalIntent }).intent = 'flank';
  });

  // Priority order: chained if/then/else tree so evaluation short-circuits on the first matching rule.
  const order: readonly [condition: string, action: string][] = [
    ['isBossLowHp', 'boss_surge'],
    ['shouldRallyPack', 'rally_pack'],
    ['isCriticallyWoundedSupport', 'retreat'],
    ['isRangedTooClose', 'kite'],
    ['inStrikeRange', 'strike'],
    ['shouldJoinRally', 'rally_pack'],
    ['shouldFlank', 'flank'],
  ];
  type RuleBranch = { if: string; then: { action: string }[]; else?: RuleBranch[] };
  let root: RuleBranch | null = null;
  for (let i = order.length - 1; i >= 0; i--) {
    const [condition, action] = order[i] as [string, string];
    // biome-ignore lint/suspicious/noThenProperty: "then" is the key Sutra's rule schema requires; the object is never awaited
    const node: RuleBranch = { if: condition, then: [{ action }] };
    if (root) node.else = [root];
    root = node;
  }
  if (root) rules.addAction(root);

  return rules;
}

const tacticalTree = buildTacticalTree();

const result: { intent: TacticalIntent } = { intent: 'advance' };

/** Evaluates a single enemy's tactical state through the Sutra behavior tree. */
export function evaluateTacticalIntent(ctx: Omit<TacticalContext, 'intent'>): TacticalIntent {
  markUsed('@yantra-core/sutra');
  result.intent = 'advance';
  tacticalTree.tick(ctx as unknown as Record<string, unknown>, result);
  return result.intent;
}
