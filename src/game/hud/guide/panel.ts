/**
 * Two-column Progressive Field Guide overlay panel.
 * Dynamically imported on demand by `src/game/hud/guide/toast.ts` so Markdown and WebP assets stay out of the boot chunk.
 */
import './guide.css';
import type { GuideArticleId } from '../../../sim/systems';
import { bindDialogKeyboard, createFocusSession } from '../dialog';
import { h, setAttr, setHidden, toggleClass } from '../dom';
import { enterPanel, spotOf, switchTab } from '../menuMotion';
import { scrollByKeys } from '../menus/keyboard';
import {
  GUIDE_ARTICLE_BY_ID,
  GUIDE_ARTICLES,
  GUIDE_CATEGORIES,
  type GuideArticle,
  renderMarkdown,
} from './articles';

function lessonNotes(id: GuideArticleId, training: number): string | undefined {
  switch (id) {
    case 'items-and-rarities':
      if (training < 21)
        return (
          '# Gear\n\nSelect a piece in your bag to compare it with what you wear. Choose **Equip** to put it on.' +
          (training >= 1
            ? '\n\nMark spare pieces as junk. **Salvage Junk** breaks them down permanently.'
            : '')
        );
      break;
    case 'outpost-services':
      if (training < 23)
        return [
          '# At the outpost',
          'Talk to Kroll for directions. Use a stim when you’re hurt. It recharges in 15 seconds.',
          training >= 3 ? 'Leave spare gear in the **Stash Locker**.' : '',
          training >= 4 ? 'Claim completed jobs at the bounty board.' : '',
          training >= 7 ? 'Pell buys spare gear at the supply counter.' : '',
          training >= 22 ? 'Save a set at the locker to equip it again later.' : '',
        ]
          .filter(Boolean)
          .join('\n\n');
      break;
    case 'augmentations':
      if (training < 21)
        return '# Skills\n\nOpen **Skills**, choose an empty slot and assign a move. Use the key shown on that slot to try it in combat.';
      break;
    case 'controls-and-ui':
      if (training < 20)
        return '# Controls\n\nMove with **W A S D**. Aim with the pointer. Left-click to attack, right-click to attack in place and press **Space** to dodge.\n\nPress **F** to interact, **Q** to heal or **I** to open your bag. Use **T** to return from a zone or open the stash in a hub. Check the dock for your current bindings.';
      break;
  }
}

export interface GuidePanelState {
  readonly unlockedIds: ReadonlySet<GuideArticleId>;
  readonly seenIds: ReadonlySet<GuideArticleId>;
  readonly testMode: boolean;
  readonly training?: number;
}

export interface GuidePanelOptions {
  readonly onClose: () => void;
  readonly onMarkSeen: (id: GuideArticleId) => void;
  readonly onUiSound?: (name: 'open' | 'close' | 'click') => void;
}

export interface GuidePanel {
  readonly el: HTMLElement;
  isOpen(): boolean;
  open(state: GuidePanelState, articleId?: GuideArticleId): void;
  close(): void;
  update(state: GuidePanelState): void;
  selectArticle(id: GuideArticleId): void;
  dispose(): void;
}

export function createGuidePanel(options: GuidePanelOptions): GuidePanel {
  let openState = false;
  let showAll = false;
  let selectedId: GuideArticleId | null = null;
  let currentState: GuidePanelState = {
    unlockedIds: new Set<GuideArticleId>(),
    seenIds: new Set<GuideArticleId>(),
    testMode: false,
  };

  const titleEl = h('h2', { class: 'dlg-title', id: 'dlg-guide-title', text: 'FIELD GUIDE' });
  const showAllInput = h('input', {
    type: 'checkbox',
    class: 'guide-show-all-input',
    'data-testid': 'guide-show-all',
  });
  const showAllLabel = h(
    'label',
    { class: 'guide-show-all' },
    showAllInput,
    h('span', { text: 'Show all entries' }),
  );
  const closeBtn = h('button', {
    type: 'button',
    class: 'btn guide-close-btn',
    'data-testid': 'guide-close',
    text: 'CLOSE [ESC]',
  });
  const headerControls = h('div', { class: 'guide-header-controls' }, showAllLabel, closeBtn);
  const header = h('div', { class: 'dlg-header guide-header' }, titleEl, headerControls);

  const tocEl = h('nav', {
    class: 'guide-toc',
    'aria-label': 'Field Guide entries',
    'data-testid': 'guide-toc',
  });
  const articleEl = h('article', {
    class: 'guide-article',
    'data-testid': 'guide-article',
  });
  scrollByKeys(articleEl, 'Guide article');
  const body = h('div', { class: 'dlg-body guide-layout' }, tocEl, articleEl);

  const el = h(
    'div',
    {
      class: 'dlg dlg-guide',
      'data-testid': 'guide-dialog',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Field Guide',
      tabindex: -1,
      hidden: true,
    },
    header,
    body,
  );

  const focusSession = createFocusSession();
  const unbindKeyboard = bindDialogKeyboard(el);

  function visibleArticles(): GuideArticle[] {
    if (showAll) return [...GUIDE_ARTICLES];
    return GUIDE_ARTICLES.filter((article) => currentState.unlockedIds.has(article.id));
  }

  function resolveSelectedId(preferred?: GuideArticleId): GuideArticleId | null {
    if (preferred && GUIDE_ARTICLE_BY_ID[preferred]) return preferred;
    const visible = visibleArticles();
    if (selectedId && (showAll || currentState.unlockedIds.has(selectedId))) return selectedId;
    return visible[0]?.id ?? GUIDE_ARTICLES[0]?.id ?? null;
  }

  function renderArticle(id: GuideArticleId | null, anchor?: string): void {
    articleEl.replaceChildren();
    if (!id) {
      articleEl.append(h('p', { class: 'guide-empty', text: 'No Field Guide entries unlocked yet.' }));
      return;
    }
    const article = GUIDE_ARTICLE_BY_ID[id];
    if (!article) return;
    setAttr(articleEl, 'data-article-id', article.id);
    const training = showAll || currentState.testMode ? 30 : (currentState.training ?? 30);
    const body = lessonNotes(id, training) ?? article.body;
    const nodes = renderMarkdown(body, (targetId, targetAnchor) => {
      options.onUiSound?.('click');
      selectArticle(targetId, targetAnchor);
    });
    articleEl.append(...nodes);
    if (anchor) {
      const target = articleEl.querySelector?.<HTMLElement>(`[data-guide-anchor="${anchor}"]`);
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ block: 'start' });
      }
    }
  }

  function renderToc(): void {
    const activeInToc =
      typeof document !== 'undefined' && typeof tocEl.contains === 'function'
        ? tocEl.contains(document.activeElement)
        : false;
    tocEl.replaceChildren();
    const visible = visibleArticles();
    for (const category of GUIDE_CATEGORIES) {
      const entries = visible.filter((article) => article.category === category);
      if (entries.length === 0) continue;
      const groupHeading = h('h3', { class: 'guide-toc-heading', text: category });
      const list = h('div', { class: 'guide-toc-group' }, groupHeading);
      for (const article of entries) {
        const unlocked = currentState.unlockedIds.has(article.id);
        const unread = !currentState.testMode && unlocked && !currentState.seenIds.has(article.id);
        const active = article.id === selectedId;
        const btn = h(
          'button',
          {
            type: 'button',
            class: 'guide-toc-item',
            'data-testid': `guide-toc-${article.id}`,
            'data-guide-id': article.id,
            'data-locked': unlocked ? 'false' : 'true',
            'data-unread': unread ? 'true' : 'false',
            'aria-current': active ? 'page' : undefined,
          },
          unread ? h('span', { class: 'guide-unread-dot', 'aria-hidden': 'true' }) : null,
          h('span', { class: 'guide-toc-title', text: article.title }),
          !unlocked ? h('span', { class: 'guide-locked-tag', text: 'LOCKED' }) : null,
        );
        toggleClass(btn, 'is-active', active);
        toggleClass(btn, 'is-locked', !unlocked);
        btn.addEventListener('click', () => {
          options.onUiSound?.('click');
          selectArticle(article.id);
        });
        list.append(btn);
      }
      tocEl.append(list);
    }
    if (activeInToc && selectedId) {
      tocEl.querySelector<HTMLButtonElement>(`[data-guide-id="${selectedId}"]`)?.focus({
        preventScroll: true,
      });
    }
  }

  function selectArticle(id: GuideArticleId, anchor?: string): void {
    if (!GUIDE_ARTICLE_BY_ID[id]) return;
    const from = id === selectedId ? null : spotOf(tocEl.querySelector('.guide-toc-item.is-active'));
    selectedId = id;
    if (currentState.unlockedIds.has(id) && !currentState.seenIds.has(id)) {
      options.onMarkSeen(id);
    }
    renderToc();
    renderArticle(selectedId, anchor);
    switchTab(from, tocEl.querySelector<HTMLElement>('.guide-toc-item.is-active'), articleEl);
  }

  showAllInput.addEventListener('change', () => {
    showAll = Boolean(showAllInput.checked);
    selectedId = resolveSelectedId(selectedId ?? undefined);
    renderToc();
    renderArticle(selectedId);
  });

  closeBtn.addEventListener('click', () => {
    options.onClose();
  });

  return {
    el,
    isOpen: () => openState,
    open(state, articleId) {
      currentState = state;
      const wasOpen = openState;
      if (!wasOpen) {
        focusSession.capture(el);
        openState = true;
        setHidden(el, false);
      }
      const nextId = resolveSelectedId(articleId);
      selectedId = nextId;
      if (nextId && currentState.unlockedIds.has(nextId) && !currentState.seenIds.has(nextId)) {
        options.onMarkSeen(nextId);
      }
      renderToc();
      renderArticle(selectedId);
      if (!wasOpen) {
        enterPanel(el);
        focusSession.focusInto(el);
      }
    },
    close() {
      if (!openState) return;
      openState = false;
      setHidden(el, true);
      focusSession.restore();
    },
    update(state) {
      currentState = state;
      if (!openState) return;
      selectedId = resolveSelectedId(selectedId ?? undefined);
      renderToc();
      renderArticle(selectedId);
    },
    selectArticle(id) {
      selectArticle(id);
    },
    dispose() {
      openState = false;
      setHidden(el, true);
      unbindKeyboard();
      focusSession.clear();
      el.remove();
    },
  };
}
