/**
 * Field Guide non-modal unlock toast pill, compact article title map, and lazy HUD controller.
 * Keeps Markdown + WebP assets out of the boot chunk by dynamically importing `./panel` only on open.
 */
import { isTestModeSearch } from '../../../engine/reducedMotion';
import {
  evaluateGuideProgress,
  GUIDE_ARTICLE_IDS,
  type GuideArticleId,
  type GuideSignals,
} from '../../../sim/systems';
import { loadAccountLedger, type RosterStorageLike, saveAccountLedger } from '../../contracts/rosterStorage';
import { h, setAttr, setHidden, setText } from '../dom';
import { activeTriggerEl } from '../focusTargets';
import type { OverlayController } from '../overlayMachine';
import type { HudState } from '../state';
import type { Ui } from '../ui';
import type { GuidePanel } from './panel';

export const GUIDE_ARTICLE_TITLES: Readonly<Record<GuideArticleId, string>> = {
  'controls-and-ui': 'Controls and HUD',
  combat: 'Combat',
  'items-and-rarities': 'Items and rarities',
  'outpost-services': 'Outpost services',
  'zones-and-clearance': 'Zones and clearance',
  augmentations: 'Augmentations and skills',
  'chassis-profiles': 'Chassis Profiles',
  'enemy-affixes-and-scaling': 'Enemy affixes and scaling',
};

const UNLOCKED_PREFIX = 'guide:unlocked:';
const SEEN_PREFIX = 'guide:seen:';
const TOAST_DURATION_MS = 5000;
const VALID_GUIDE_IDS: ReadonlySet<string> = new Set(GUIDE_ARTICLE_IDS);

export interface GuideUnlockToastOptions {
  readonly onOpenArticle: (id: GuideArticleId) => void;
  readonly durationMs?: number;
}

export interface GuideUnlockToast {
  readonly el: HTMLButtonElement;
  show(id: GuideArticleId, opts?: { reducedMotion?: boolean }): void;
  hide(): void;
  isVisible(): boolean;
  currentArticleId(): GuideArticleId | null;
  dispose(): void;
}

export function createGuideUnlockToast(options: GuideUnlockToastOptions): GuideUnlockToast {
  const durationMs = options.durationMs ?? TOAST_DURATION_MS;
  let activeId: GuideArticleId | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const el = h('button', {
    type: 'button',
    class: 'guide-unlock-toast',
    'data-testid': 'guide-unlock-toast',
    role: 'status',
    'aria-live': 'polite',
    tabindex: -1,
    hidden: true,
  });

  function clearTimer(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function hide(): void {
    clearTimer();
    activeId = null;
    setHidden(el, true);
    setAttr(el, 'data-article-id', null);
  }

  el.addEventListener('click', () => {
    if (disposed || !activeId) return;
    const target = activeId;
    hide();
    options.onOpenArticle(target);
  });

  return {
    el,
    show(id, opts) {
      if (disposed) return;
      clearTimer();
      activeId = id;
      const title = GUIDE_ARTICLE_TITLES[id] ?? id;
      setText(el, `NEW GUIDE ENTRY · ${title}`);
      setAttr(el, 'data-article-id', id);
      setAttr(el, 'data-reduced-motion', opts?.reducedMotion ? 'true' : 'false');
      setHidden(el, false);
      timer = setTimeout(() => {
        timer = null;
        if (!disposed) hide();
      }, durationMs);
    },
    hide,
    isVisible: () => !el.hidden && activeId !== null,
    currentArticleId: () => activeId,
    dispose() {
      disposed = true;
      hide();
      el.remove();
    },
  };
}

function extractGuideSignals(s: HudState): GuideSignals {
  const hasSkills = Boolean(s.skills?.slots?.some((slot) => Boolean(slot?.skillId)));
  const hasActiveAilment = Boolean(
    s.ailments && Object.values(s.ailments).some((entry) => entry.active || entry.stacks > 0),
  );
  return {
    onboardingStage: s.onboardingStage ?? 3,
    prologueStep: s.prologue?.step,
    prologueCompleted: s.prologue?.prologueCompleted,
    sampleItemSeen: Boolean(s.prologue?.sampleItemSpawned || s.prologue?.sampleItemPickedUp),
    scene: s.scene,
    level: s.character?.level ?? 1,
    kills: s.kills,
    sectorsCleared: s.telemetry.sectorsCleared,
    itemCount: s.items.length,
    hasSkills,
    hasActiveAilment,
    hasBoss: Boolean(s.boss),
    hasSectorClearance: Boolean(s.sectorClearance),
  };
}

function readPersistedGuideSets(storage?: RosterStorageLike | null): {
  unlocked: Set<GuideArticleId>;
  seen: Set<GuideArticleId>;
} {
  const unlocked = new Set<GuideArticleId>();
  const seen = new Set<GuideArticleId>();
  try {
    const ledger = loadAccountLedger(storage);
    for (const entry of ledger.unlockedCodexIds) {
      if (entry.startsWith(UNLOCKED_PREFIX)) {
        const id = entry.slice(UNLOCKED_PREFIX.length);
        if (VALID_GUIDE_IDS.has(id)) unlocked.add(id as GuideArticleId);
      } else if (entry.startsWith(SEEN_PREFIX)) {
        const id = entry.slice(SEEN_PREFIX.length);
        if (VALID_GUIDE_IDS.has(id)) seen.add(id as GuideArticleId);
      }
    }
  } catch {
    // Storage unavailable in Node/headless environments: continue in memory.
  }
  return { unlocked, seen };
}

function persistGuideSets(
  unlocked: ReadonlySet<GuideArticleId>,
  seen: ReadonlySet<GuideArticleId>,
  storage?: RosterStorageLike | null,
): void {
  try {
    const ledger = loadAccountLedger(storage);
    const preserved = ledger.unlockedCodexIds.filter(
      (entry) => !entry.startsWith(UNLOCKED_PREFIX) && !entry.startsWith(SEEN_PREFIX),
    );
    const nextIds = [
      ...preserved,
      ...Array.from(unlocked, (id) => `${UNLOCKED_PREFIX}${id}`),
      ...Array.from(seen, (id) => `${SEEN_PREFIX}${id}`),
    ];
    saveAccountLedger({ ...ledger, unlockedCodexIds: nextIds }, storage);
  } catch {
    // Storage unavailable or full: continue cleanly in memory.
  }
}

export interface GuideControllerOptions {
  readonly hostEl: HTMLElement;
  readonly overlay: OverlayController;
  readonly ui: Pick<Ui, 'sound'>;
  readonly signal: AbortSignal;
  readonly dockGuideBtn: HTMLElement;
  readonly onUnreadChange: (unreadCount: number) => void;
  readonly rerender: () => void;
  readonly canOpen?: () => boolean;
  readonly testMode?: boolean;
  readonly storage?: RosterStorageLike | null;
}

export interface GuideController {
  readonly toastEl: HTMLElement;
  getDialogEl(): HTMLElement | null;
  getUnreadCount(): number;
  getUnlockedIds(): readonly GuideArticleId[];
  open(articleId?: GuideArticleId): void;
  setOpen(open: boolean, articleId?: GuideArticleId): void;
  update(s: HudState): void;
  dispose(): void;
}

export function createGuideController(options: GuideControllerOptions): GuideController {
  const testMode = options.testMode ?? isTestModeSearch();
  const persisted = testMode
    ? {
        unlocked: new Set<GuideArticleId>(GUIDE_ARTICLE_IDS),
        seen: new Set<GuideArticleId>(GUIDE_ARTICLE_IDS),
      }
    : readPersistedGuideSets(options.storage);
  const unlockedSet = persisted.unlocked;
  const seenSet = persisted.seen;
  const dockBadge = options.dockGuideBtn.querySelector?.<HTMLElement>('.dock-badge') ?? null;

  let panel: GuidePanel | null = null;
  let panelLoading: Promise<GuidePanel> | null = null;
  let wantOpen = false;
  let pendingArticleId: GuideArticleId | undefined;
  let disposed = false;
  let lastStage: 0 | 1 | 2 | 3 = 3;
  let lastSignalKey = '';
  let lastSkillsRef: HudState['skills'] | undefined;
  let lastAilmentsRef: HudState['ailments'] | undefined;
  let cachedHasSkills = false;
  let cachedHasAilment = false;

  const toast = createGuideUnlockToast({
    onOpenArticle(id) {
      open(id);
    },
  });

  function computeUnreadCount(): number {
    if (testMode) return 0;
    let count = 0;
    for (const id of unlockedSet) {
      if (!seenSet.has(id)) count++;
    }
    return count;
  }

  function panelState() {
    return {
      unlockedIds: unlockedSet,
      seenIds: seenSet,
      testMode,
    };
  }

  function syncBadges(): void {
    const unread = computeUnreadCount();
    options.onUnreadChange(unread);
    setAttr(options.dockGuideBtn, 'data-unlocked-guide', String(unlockedSet.size));
    setAttr(options.dockGuideBtn, 'data-unread-guide', unread > 0 ? String(unread) : null);
    if (dockBadge) {
      setHidden(dockBadge, unread === 0);
      if (unread > 0) setText(dockBadge, String(unread));
    }
    setHidden(options.dockGuideBtn, lastStage === 0 && unlockedSet.size < 2);
  }

  function markSeen(id: GuideArticleId): void {
    if (testMode || seenSet.has(id)) return;
    seenSet.add(id);
    persistGuideSets(unlockedSet, seenSet, options.storage);
    syncBadges();
  }

  function ensurePanel(): Promise<GuidePanel> {
    if (panel) return Promise.resolve(panel);
    if (!panelLoading) {
      panelLoading = import('./panel')
        .then((mod) => {
          const created = mod.createGuidePanel({
            onClose: () => {
              options.ui.sound('close');
              options.overlay.send({ type: 'TOGGLE_GUIDE', open: false });
              options.rerender();
            },
            onMarkSeen: markSeen,
            onUiSound: (name) => options.ui.sound(name),
          });
          if (disposed) {
            created.dispose();
            return created;
          }
          panel = created;
          options.hostEl.append(created.el);
          return created;
        })
        .catch((err) => {
          panelLoading = null;
          throw err;
        });
    }
    return panelLoading;
  }

  function setOpen(nextOpen: boolean, articleId?: GuideArticleId): void {
    wantOpen = nextOpen;
    if (articleId) pendingArticleId = articleId;
    if (!nextOpen) {
      pendingArticleId = undefined;
      panel?.close();
      return;
    }
    toast.hide();
    if (panel) {
      const target = pendingArticleId;
      pendingArticleId = undefined;
      panel.open(panelState(), target);
      return;
    }
    void ensurePanel()
      .then((loaded) => {
        if (disposed || !wantOpen) return;
        const target = pendingArticleId;
        pendingArticleId = undefined;
        loaded.open(panelState(), target);
      })
      .catch(() => {
        if (disposed || !wantOpen) return;
        wantOpen = false;
        if (options.overlay.isOpen('guide')) {
          options.overlay.send({ type: 'TOGGLE_GUIDE', open: false });
          options.rerender();
        }
      });
  }

  function open(articleId?: GuideArticleId): void {
    if (options.canOpen && !options.canOpen()) return;
    if (articleId) pendingArticleId = articleId;
    if (options.overlay.isOpen('guide')) {
      setOpen(true, articleId);
      return;
    }
    options.ui.sound('open');
    options.overlay.send({
      type: 'TOGGLE_GUIDE',
      open: true,
      returnFocusEl: activeTriggerEl(),
    });
    options.rerender();
  }

  options.dockGuideBtn.addEventListener(
    'click',
    () => {
      if (options.canOpen && !options.canOpen()) return;
      if (options.overlay.isOpen('guide')) {
        options.ui.sound('close');
        options.overlay.send({ type: 'TOGGLE_GUIDE', open: false });
        options.rerender();
      } else {
        open();
      }
    },
    { signal: options.signal },
  );

  syncBadges();

  return {
    toastEl: toast.el,
    getDialogEl: () => panel?.el ?? null,
    getUnreadCount: computeUnreadCount,
    getUnlockedIds: () => Array.from(unlockedSet),
    open,
    setOpen,
    update(s) {
      const stage = s.onboardingStage ?? 3;
      const stageChanged = stage !== lastStage;
      lastStage = stage;
      if (testMode || s.flow !== 'playing' || options.overlay.isOpen()) {
        if (toast.isVisible()) toast.hide();
      }
      if (s.skills !== lastSkillsRef) {
        lastSkillsRef = s.skills;
        cachedHasSkills = Boolean(s.skills?.slots?.some((slot) => Boolean(slot?.skillId)));
      }
      if (s.ailments !== lastAilmentsRef) {
        lastAilmentsRef = s.ailments;
        cachedHasAilment = Boolean(
          s.ailments && Object.values(s.ailments).some((entry) => entry.active || entry.stacks > 0),
        );
      }
      const p = s.prologue;
      const sampleItemSeen = Boolean(p?.sampleItemSpawned || p?.sampleItemPickedUp);
      const hasBoss = Boolean(s.boss);
      const hasClearance = Boolean(s.sectorClearance);
      const signalKey = `${stage}|${p?.step ?? ''}|${p?.prologueCompleted ? 1 : 0}|${sampleItemSeen ? 1 : 0}|${s.scene}|${s.character?.level ?? 1}|${s.kills}|${s.telemetry.sectorsCleared}|${s.items.length}|${cachedHasSkills ? 1 : 0}|${cachedHasAilment ? 1 : 0}|${hasBoss ? 1 : 0}|${hasClearance ? 1 : 0}`;
      if (!stageChanged && signalKey === lastSignalKey) return;
      lastSignalKey = signalKey;

      const progress = evaluateGuideProgress(extractGuideSignals(s), unlockedSet, { testMode });
      let unlockedChanged = false;
      if (!testMode) {
        for (const id of progress.newlyUnlockedIds) {
          if (!unlockedSet.has(id)) {
            unlockedSet.add(id);
            unlockedChanged = true;
          }
        }
        if (unlockedChanged) {
          persistGuideSets(unlockedSet, seenSet, options.storage);
        }
      }
      if (unlockedChanged || stageChanged) {
        syncBadges();
        panel?.update(panelState());
      }

      if (testMode || s.flow !== 'playing' || options.overlay.isOpen()) return;
      if (progress.newlyUnlockedIds.length > 0) {
        const latest = progress.newlyUnlockedIds[progress.newlyUnlockedIds.length - 1];
        if (latest) {
          toast.show(latest, { reducedMotion: s.settings.reducedMotion });
        }
      }
    },
    dispose() {
      disposed = true;
      wantOpen = false;
      toast.dispose();
      panel?.dispose();
      panel = null;
    },
  };
}
