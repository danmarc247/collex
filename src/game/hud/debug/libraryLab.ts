/**
 * Debug tab: LIBRARY LAB (replaces the old "LIBRARIES & GRAPH" list).
 *
 * One card per entry of src/engine/libraryRegistry.ts, grouped by layer: wiring status checked
 * against the call sites, the honest note where the role text claims more, calls this session from
 * `markUsed` (game calls and lab calls shown apart), and a RUN SAMPLE button from librarySamples.ts.
 * Counts refresh once a second only while this tab is open.
 */
import {
  type LibraryEntry,
  type LibraryLayer,
  LOADED_LIBRARIES,
  usageCount,
} from '../../../engine/libraryRegistry';
import { h, setText } from '../dom';
import { SAMPLES } from './librarySamples';
import type { DebugTabMount } from './types';
import { chip, searchBox, section, toolbar } from './ui';

const WIRING_LABEL: Record<LibraryEntry['wiring'], string> = {
  game: 'WIRED',
  partial: 'PARTLY WIRED',
  'adapter-only': 'ADAPTER ONLY',
  core: 'CORE',
};

/** Libraries whose game call site has no markUsed (the file belongs to the sim generator work). */
const NOT_COUNTED: ReadonlySet<string> = new Set(['simplex-noise']);

export const mountLibraryLab: DebugTabMount = (ctx) => {
  const labCalls = new Map<string, number>();
  const counters: { pkg: string; el: HTMLElement }[] = [];
  let seed = 7;
  const demo = h('div', { class: 'dbgx-lab-demo', 'aria-hidden': 'true' });

  const refreshCounts = () => {
    for (const c of counters) {
      const total = usageCount(c.pkg);
      const lab = labCalls.get(c.pkg) ?? 0;
      const game = total - lab;
      setText(c.el, `${game} GAME CALLS${lab ? ` · ${lab} LAB` : ''}`);
      c.el.className = `dbgx-chip ${game > 0 ? 'live' : 'muted-chip'}`;
    }
  };

  function card(lib: LibraryEntry): HTMLElement {
    const counted = lib.wiring !== 'core' && !NOT_COUNTED.has(lib.pkg);
    const count = chip(counted ? '' : 'NOT COUNTED', 'muted-chip');
    if (counted) counters.push({ pkg: lib.pkg, el: count });
    const out = h('div', { class: 'dbgx-lab-out', role: 'status' });
    const visual = h('div');
    const run = h('button', { type: 'button', class: 'dbg-jump', text: 'RUN SAMPLE' });
    const sample = SAMPLES[lib.pkg];
    if (!sample) run.disabled = true;
    run.addEventListener('click', () => {
      if (!sample) return;
      run.disabled = true;
      setText(out, 'running...');
      out.classList.remove('fail');
      visual.replaceChildren();
      const before = usageCount(lib.pkg);
      sample({ seed, demo })
        .then((r) => {
          setText(out, r.text);
          out.classList.toggle('fail', !r.ok);
          if (r.visual) visual.replaceChildren(r.visual);
          ctx.log(`${lib.pkg}: ${r.ok ? 'sample ran' : 'sample could not run'}`);
        })
        .catch((err: unknown) => {
          setText(out, `failed: ${String(err)}`);
          out.classList.add('fail');
        })
        .finally(() => {
          labCalls.set(lib.pkg, (labCalls.get(lib.pkg) ?? 0) + usageCount(lib.pkg) - before);
          run.disabled = false;
          refreshCounts();
        });
    });
    const el = h(
      'div',
      { class: 'dbg-card', 'data-lib': lib.pkg },
      h(
        'div',
        { class: 'dbg-card-head' },
        h('strong', { class: 'mono', text: `${lib.pkg}@${lib.version}` }),
        chip(
          WIRING_LABEL[lib.wiring],
          lib.wiring === 'adapter-only' ? 'warn' : lib.wiring === 'partial' ? 'prio-2' : 'type',
        ),
        lib.wiring === 'core' ? '' : count,
        run,
      ),
      h('div', { class: 'small', text: lib.role }),
      lib.note ? h('div', { class: 'small dbgx-notes', text: lib.note }) : '',
      h('div', {
        class: 'muted small mono',
        text: `${lib.module}  |  IN ← ${lib.readsFrom.join(', ') || '(root)'}  |  OUT → ${lib.feedsInto.join(', ') || '(terminal)'}`,
      }),
      out,
      visual,
    );
    el.dataset.search = `${lib.pkg} ${lib.role} ${lib.module} ${lib.layer}`.toLowerCase();
    return el;
  }

  const groups = new Map<LibraryLayer, LibraryEntry[]>();
  for (const lib of LOADED_LIBRARIES) groups.set(lib.layer, [...(groups.get(lib.layer) ?? []), lib]);
  const cards: HTMLElement[] = [];
  const body = h('div', { class: 'dbg-section' });
  for (const [layer, libs] of groups) {
    const list = libs.map(card);
    cards.push(...list);
    body.append(
      h('h4', { class: 'dbg-group-title', text: `${layer.toUpperCase()} (${libs.length})` }),
      h('div', { class: 'dbgx-lab' }, ...list),
    );
  }

  const seedInput = h('input', {
    type: 'number',
    class: 'dbgx-search mono',
    value: String(seed),
    'aria-label': 'Sample seed',
    min: 0,
    step: 1,
  });
  seedInput.style.minWidth = '90px';
  seedInput.addEventListener('input', () => {
    const v = Number.parseInt(seedInput.value, 10);
    if (Number.isFinite(v)) seed = v >>> 0;
  });
  seedInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') e.stopPropagation();
  });
  const totals = (['game', 'partial', 'adapter-only', 'core'] as const).map((w) =>
    chip(`${WIRING_LABEL[w]} ${LOADED_LIBRARIES.filter((l) => l.wiring === w).length}`),
  );

  const el = section(
    toolbar(
      searchBox('Filter libraries', (q) => {
        const s = q.trim().toLowerCase();
        for (const c of cards) c.hidden = s !== '' && !(c.dataset.search ?? '').includes(s);
      }),
      h('label', { class: 'small mono', text: 'SEED ' }, seedInput),
      demo,
      ...totals,
    ),
    h('p', {
      class: 'muted small',
      text: 'Calls are counted by markUsed() inside each adapter entry point since page load. RUN SAMPLE uses its own instances and never touches the running game; its calls are counted as LAB.',
    }),
    body,
  );
  el.dataset.testid = 'dbg-lab';
  refreshCounts();
  const timer = window.setInterval(refreshCounts, 1000);
  return { el, dispose: () => window.clearInterval(timer) };
};
