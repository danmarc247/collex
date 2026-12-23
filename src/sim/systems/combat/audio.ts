import { emit, type SimInternal } from '../internal';

export function emitAudioEvent(sim: SimInternal, event: Record<string, unknown>): void {
  emit(sim, event as unknown as Parameters<typeof emit>[1]);
}
