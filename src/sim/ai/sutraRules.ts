/**
 * Declarative Tactical AI & Game-Rule Engine powered by `@yantra-core/sutra`.
 *
 * Pure headless `src/sim/` rule tree: evaluates enemy role, distance, HP ratio, pack density,
 * and elite/boss state into deterministic tactical intents (`strike`, `flank`, `kite`, `retreat`,
 * `rally_pack`, `boss_surge`, `advance`) with zero DOM or Three.js coupling.
 */
import { createSutra } from '@yantra-core/sutra';
import type { EnemyKind } from '../level/schema';
import { markUsed } from '../usage';

export type TacticalIntent =
  'advance' | 'strike' | 'flank' | 'kite' | 'retreat' | 'rally_pack' | 'boss_surge';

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
    const out = gs as { intent: TacticalIntent };
    if (out.intent === 'advance') out.intent = 'rally_pack';
  });
  rules.on('retreat', (_d, _n, gs) => {
    const out = gs as { intent: TacticalIntent };
    if (out.intent === 'advance') out.intent = 'retreat';
  });
  rules.on('kite', (_d, _n, gs) => {
    const out = gs as { intent: TacticalIntent };
    if (out.intent === 'advance') out.intent = 'kite';
  });
  rules.on('strike', (_d, _n, gs) => {
    const out = gs as { intent: TacticalIntent };
    if (out.intent === 'advance') out.intent = 'strike';
  });
  rules.on('flank', (_d, _n, gs) => {
    const out = gs as { intent: TacticalIntent };
    if (out.intent === 'advance') out.intent = 'flank';
  });

  // Priority order: the first rule whose condition holds sets the intent.
  const order: readonly [condition: string, action: string][] = [
    ['isBossLowHp', 'boss_surge'],
    ['shouldRallyPack', 'rally_pack'],
    ['isCriticallyWoundedSupport', 'retreat'],
    ['isRangedTooClose', 'kite'],
    ['inStrikeRange', 'strike'],
    ['shouldJoinRally', 'rally_pack'],
    ['shouldFlank', 'flank'],
  ];
  for (const [condition, action] of order) {
    // biome-ignore lint/suspicious/noThenProperty: "then" is the key Sutra's rule schema requires; the object is never awaited
    rules.addAction({ if: condition, then: [{ action }] });
  }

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
