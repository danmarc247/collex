/** Barks and notifications: speaker + line, bottom-centre stack bounded via FIFO toast queue. */
import { createBoundedToastQueue, SWISS_GRID_TOKENS, type ToastKind } from '../../engine/motionCounters';
import { formatSpeakerDisplayName } from './conversation';
import { h, setHidden } from './dom';
import type { Part } from './part';
import type { HudState } from './state';

export const BARK_LIFETIME_MS = 6000;
export const MAX_VISIBLE_TOASTS = SWISS_GRID_TOKENS.maxVisibleToasts;

interface ToastMeta {
  speaker: string;
  line: string;
  barkId?: number;
  kind: ToastKind;
}

export interface BarksPart extends Part {
  dispose(): void;
  push(speaker: string, line: string, kind?: ToastKind, opts?: { durationMs?: number }): void;
  step(dtMs: number): void;
  clear(): void;
  visibleCount(): number;
}

export function createBarks(): BarksPart {
  const el = h('div', { class: 'barks', 'aria-live': 'polite', role: 'log', 'aria-label': 'subtitles' });
  const queue = createBoundedToastQueue(MAX_VISIBLE_TOASTS);
  const rows = new Map<number, HTMLElement>();
  const timers = new Map<number, ReturnType<typeof setTimeout>>();
  const meta = new Map<number, ToastMeta>();
  /** Ids already shown (so an expired bark that stays in the store is not re-added). */
  const seen = new Set<number>();
  let lastTickMs = Date.now();

  const advanceElapsed = (): void => {
    const nowMs = Date.now();
    const dtMs = Math.max(0, nowMs - lastTickMs);
    lastTickMs = nowMs;
    if (dtMs > 0) queue.step(dtMs);
  };

  const dropArtifacts = (id: number): void => {
    const row = rows.get(id);
    if (row) row.remove();
    rows.delete(id);
    const t = timers.get(id);
    if (t !== undefined) clearTimeout(t);
    timers.delete(id);
    meta.delete(id);
  };

  const makeRow = (id: number, entry: ToastMeta): HTMLElement => {
    // Spoken lines carry the story's speaker tags; stage directions have no speaker to show.
    const speaker = entry.kind === 'bark' ? formatSpeakerDisplayName(entry.speaker) : entry.speaker;
    return h(
      'div',
      {
        class: entry.kind === 'bark' ? 'bark' : `bark bark-${entry.kind}`,
        'data-bark': entry.barkId ?? id,
        'data-toast-kind': entry.kind,
      },
      speaker ? h('span', { class: 'bark-speaker', text: speaker }) : null,
      h('span', { class: 'bark-line', text: entry.line }),
    );
  };

  const syncDom = (): void => {
    const visible = queue.visible();
    const visibleIds = new Set<number>();
    for (const item of visible) visibleIds.add(item.id);

    for (const id of [...rows.keys()]) {
      if (!visibleIds.has(id)) dropArtifacts(id);
    }
    for (const id of [...meta.keys()]) {
      if (!visibleIds.has(id)) meta.delete(id);
    }
    for (const id of [...timers.keys()]) {
      if (!visibleIds.has(id)) {
        const t = timers.get(id);
        if (t !== undefined) clearTimeout(t);
        timers.delete(id);
      }
    }

    for (const item of visible) {
      if (rows.has(item.id)) continue;
      const entry = meta.get(item.id) ?? {
        speaker: item.kind.toUpperCase(),
        line: item.message,
        kind: item.kind,
      };
      const row = makeRow(item.id, entry);
      rows.set(item.id, row);
      el.append(row);
    }
  };

  const scheduleTimer = (id: number, delayMs: number): void => {
    const prev = timers.get(id);
    if (prev !== undefined) clearTimeout(prev);
    timers.set(
      id,
      setTimeout(
        () => {
          timers.delete(id);
          advanceElapsed();
          const remaining = queue.visible().find((item) => item.id === id)?.remainingMs;
          if (remaining !== undefined && remaining > 0) {
            scheduleTimer(id, Math.ceil(remaining));
            return;
          }
          syncDom();
        },
        Math.max(1, Math.ceil(delayMs)),
      ),
    );
  };

  const enqueue = (
    speaker: string,
    line: string,
    kind: ToastKind = 'bark',
    opts?: { durationMs?: number; barkId?: number },
  ): void => {
    const durationMs = Math.max(1, opts?.durationMs ?? BARK_LIFETIME_MS);
    const toast = queue.push(line, kind, { durationMs });
    meta.set(toast.id, { speaker, line, barkId: opts?.barkId, kind });
    scheduleTimer(toast.id, toast.durationMs);
  };

  return {
    el,
    update(s: HudState) {
      const suppressed = !s.settings.subtitles || Boolean(s.conversation);
      setHidden(el, suppressed);
      if (suppressed) queue.clear();
      advanceElapsed();

      const live = new Set<number>();
      for (const b of s.barks) {
        live.add(b.id);
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        if (suppressed) continue;
        enqueue(b.speaker, b.line, 'bark', { durationMs: BARK_LIFETIME_MS, barkId: b.id });
      }

      syncDom();

      const activeBarkIds = new Set<number>();
      for (const entry of meta.values()) {
        if (entry.barkId !== undefined) activeBarkIds.add(entry.barkId);
      }
      for (const id of [...seen]) {
        if (!live.has(id) && !activeBarkIds.has(id)) seen.delete(id);
      }
    },
    push(speaker: string, line: string, kind: ToastKind = 'info', opts?: { durationMs?: number }) {
      advanceElapsed();
      enqueue(speaker, line, kind, opts);
      syncDom();
    },
    step(dtMs: number) {
      queue.step(dtMs);
      lastTickMs = Date.now();
      syncDom();
    },
    clear() {
      queue.clear();
      syncDom();
    },
    visibleCount() {
      return queue.visible().length;
    },
    dispose() {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
      for (const row of rows.values()) row.remove();
      rows.clear();
      meta.clear();
      seen.clear();
      queue.clear();
    },
  };
}
