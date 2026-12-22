/** What the passives report to the HUD and the sounds, and how its numbers are rounded. */
import type { SurvivalPassiveId } from './passives.data';

export type PassiveProcPhase = 'proc' | 'expire' | 'deflect' | 'cheatDeath';

export interface PassiveProcEvent {
  type: 'passiveProc';
  passiveId: SurvivalPassiveId;
  phase: PassiveProcPhase;
  value: number;
  cooldownSteps: number;
}

export type PassiveEventSink = PassiveProcEvent[] | ((ev: PassiveProcEvent) => void);

export function emitPassiveEvent(
  events: PassiveProcEvent[],
  sink: PassiveEventSink | undefined,
  ev: PassiveProcEvent,
): void {
  events.push(ev);
  if (!sink) return;
  if (typeof sink === 'function') sink(ev);
  else sink.push(ev);
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
