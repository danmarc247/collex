/**
 * Debug tab: LIBRARY LAB (replaces the old "LIBRARIES & GRAPH" list).
 *
 * Includes:
 *  - Live Per-Library Memory & CPU Profiler (JS Heap, GPU VRAM, est. code footprint,
 *    heap delta on sample run, session call counts, avg/max CPU ms, and % of 16.67 ms budget),
 *    with a one-click PROFILE ALL (MEM + CPU) button and sorting by Memory / CPU / Name.
 *  - One card per entry of src/engine/libraryRegistry.ts, grouped by layer, with RUN SAMPLE.
 * Counts and memory telemetry refresh once a second only while this tab is open.
 */
import {
  type LibraryProfileRow,
  profileLibraryCall,
  resetLibraryProfiler,
  snapshotLibraryProfile,
} from '../../../engine/libraryProfiler';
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

type ProfileSortMode = 'mem' | 'cpu' | 'name';

function formatKb(kb: number): string {
  return kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${Math.round(kb)} KB`;
}

function formatHeapDelta(deltaKb: number | null): string {
  if (deltaKb === null) return '—';
  const sign = deltaKb > 0 ? '+' : '';
  return `${sign}${deltaKb.toFixed(1)} KB`;
}

export const mountLibraryLab: DebugTabMount = (ctx) => {
  const labCalls = new Map<string, number>();
  const counters: { pkg: string; el: HTMLElement }[] = [];
  let seed = 7;
  let sortMode: ProfileSortMode = 'mem';
  let profilingAll = false;
  const demo = h('div', { class: 'dbgx-lab-demo', 'aria-hidden': 'true' });

  // ---------------------------------------------------------------------------
  // Per-Library Memory & CPU Telemetry Panel
  // ---------------------------------------------------------------------------
  const heapChip = chip('JS HEAP: —', 'type');
  const vramChip = chip('GPU VRAM: —', 'type');
  const codeChip = chip('EST. CODE: —', 'muted-chip');
  const cpuChip = chip('TRACKED CPU: 0.00 ms', 'muted-chip');
  const profileTableBody = h('tbody');

  const sortRows = (rows: readonly LibraryProfileRow[]): LibraryProfileRow[] => {
    const copy = [...rows];
    if (sortMode === 'cpu') {
      copy.sort(
        (a, b) => b.totalCpuMs - a.totalCpuMs || b.avgCpuMs - a.avgCpuMs || a.pkg.localeCompare(b.pkg),
      );
    } else if (sortMode === 'name') {
      copy.sort((a, b) => a.pkg.localeCompare(b.pkg));
    } else {
      copy.sort(
        (a, b) =>
          b.liveVramMb * 1024 + b.estCodeKb - (a.liveVramMb * 1024 + a.estCodeKb) ||
          a.pkg.localeCompare(b.pkg),
      );
    }
    return copy;
  };

  const refreshProfileTable = () => {
    const snap = snapshotLibraryProfile();
    setText(
      heapChip,
      snap.jsHeapUsedMb !== null
        ? `JS HEAP: ${snap.jsHeapUsedMb.toFixed(1)} / ${(snap.jsHeapTotalMb ?? 0).toFixed(1)} MB`
        : 'JS HEAP: N/A (Chromium only)',
    );
    setText(vramChip, `GPU VRAM: ${snap.gpuVramUsedMb.toFixed(1)} / ${snap.gpuVramBudgetMb.toFixed(0)} MB`);
    setText(codeChip, `EST. CODE: ${(snap.totalEstCodeKb / 1024).toFixed(2)} MB`);
    setText(cpuChip, `TRACKED CPU: ${snap.totalTrackedCpuMs.toFixed(2)} ms`);

    const sorted = sortRows(snap.rows);
    const trNodes = sorted.map((row) =>
      h(
        'tr',
        {},
        h('td', { class: 'mono', text: row.pkg }),
        h('td', { class: 'mono', text: formatKb(row.estCodeKb) }),
        h('td', { class: 'mono', text: row.liveVramMb > 0 ? `${row.liveVramMb.toFixed(1)} MB` : '—' }),
        h('td', { class: 'mono', text: formatHeapDelta(row.lastHeapDeltaKb) }),
        h('td', { class: 'mono', text: String(row.calls) }),
        h('td', {
          class: 'mono',
          text: row.timedCalls > 0 ? `${row.avgCpuMs.toFixed(2)} / ${row.maxCpuMs.toFixed(2)} ms` : '—',
        }),
        h('td', {
          class: 'mono',
          text: row.timedCalls > 0 ? `${row.frameBudgetPct.toFixed(1)}%` : '—',
        }),
      ),
    );
    profileTableBody.replaceChildren(...trNodes);
  };

  const refreshCounts = () => {
    for (const c of counters) {
      const total = usageCount(c.pkg);
      const lab = labCalls.get(c.pkg) ?? 0;
      const game = total - lab;
      setText(c.el, `${game} GAME CALLS${lab ? ` · ${lab} LAB` : ''}`);
      c.el.className = `dbgx-chip ${game > 0 ? 'live' : 'muted-chip'}`;
    }
    refreshProfileTable();
  };

  const profileAllBtn = h('button', { type: 'button', class: 'dbg-jump', text: 'PROFILE ALL (MEM + CPU)' });
  const resetProfBtn = h('button', { type: 'button', class: 'dbg-jump', text: 'RESET' });
  const sortMemBtn = h('button', { type: 'button', class: 'dbg-jump', text: 'SORT: MEM ↓' });
  const sortCpuBtn = h('button', { type: 'button', class: 'dbg-jump', text: 'SORT: CPU ↓' });
  const sortNameBtn = h('button', { type: 'button', class: 'dbg-jump', text: 'SORT: NAME' });

  sortMemBtn.addEventListener('click', () => {
    sortMode = 'mem';
    refreshProfileTable();
  });
  sortCpuBtn.addEventListener('click', () => {
    sortMode = 'cpu';
    refreshProfileTable();
  });
  sortNameBtn.addEventListener('click', () => {
    sortMode = 'name';
    refreshProfileTable();
  });
  resetProfBtn.addEventListener('click', () => {
    resetLibraryProfiler();
    refreshProfileTable();
    ctx.log('Library CPU/Memory profiler counters reset.');
  });

  profileAllBtn.addEventListener('click', async () => {
    if (profilingAll) return;
    profilingAll = true;
    profileAllBtn.disabled = true;
    setText(profileAllBtn, 'PROFILING...');
    try {
      for (const lib of LOADED_LIBRARIES) {
        const sample = SAMPLES[lib.pkg];
        if (!sample) continue;
        const before = usageCount(lib.pkg);
        try {
          await profileLibraryCall(lib.pkg, () =>
            sample({ seed, demo, createStore: ctx.createStore, runStorySample: ctx.intents?.runStorySample }),
          );
        } catch {
          // Individual sample failures should not abort the full profile sweep.
        } finally {
          labCalls.set(lib.pkg, (labCalls.get(lib.pkg) ?? 0) + usageCount(lib.pkg) - before);
        }
      }
      ctx.log('Library Memory & CPU profile sweep completed.');
    } finally {
      profilingAll = false;
      profileAllBtn.disabled = false;
      setText(profileAllBtn, 'PROFILE ALL (MEM + CPU)');
      refreshCounts();
    }
  });

  const profileTable = h(
    'table',
    { class: 'dbg-card small', style: 'width:100%;border-collapse:collapse;text-align:left;' },
    h(
      'thead',
      {},
      h(
        'tr',
        {},
        h('th', { text: 'LIBRARY' }),
        h('th', { text: 'EST. CODE' }),
        h('th', { text: 'GPU VRAM' }),
        h('th', { text: 'HEAP Δ' }),
        h('th', { text: 'CALLS' }),
        h('th', { text: 'CPU AVG / MAX' }),
        h('th', { text: '% 16.7ms' }),
      ),
    ),
    profileTableBody,
  );

  const profilerSection = h(
    'div',
    { class: 'dbg-section', 'data-testid': 'dbg-lib-profiler' },
    h('h4', { class: 'dbg-group-title', text: 'MEMORY & CPU PROFILER (PER LIBRARY)' }),
    toolbar(
      heapChip,
      vramChip,
      codeChip,
      cpuChip,
      profileAllBtn,
      sortMemBtn,
      sortCpuBtn,
      sortNameBtn,
      resetProfBtn,
    ),
    h('p', {
      class: 'muted small',
      text: 'EST. CODE is minified bundle floor; GPU VRAM tracks live Three.js textures/geometry/characters; HEAP Δ & CPU AVG/MAX are measured live via performance.memory & performance.now() when samples run.',
    }),
    profileTable,
  );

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
      profileLibraryCall(lib.pkg, () =>
        sample({ seed, demo, createStore: ctx.createStore, runStorySample: ctx.intents?.runStorySample }),
      )
        .then(({ result: r, durationMs, heapDeltaKb }) => {
          const perfNote = `  [${durationMs.toFixed(2)} ms${heapDeltaKb !== null ? ` · heap ${formatHeapDelta(heapDeltaKb)}` : ''}]`;
          setText(out, `${r.text}${perfNote}`);
          out.classList.toggle('fail', !r.ok);
          if (r.visual) visual.replaceChildren(r.visual);
          ctx.log(
            `${lib.pkg}: ${r.ok ? 'sample ran' : 'sample could not run'} (${durationMs.toFixed(2)} ms)`,
          );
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
      lib.packages
        ? h('div', {
            class: 'small mono',
            text: Object.entries(lib.packages)
              .map(([name, version]) => `${name}@${version}`)
              .join(' · '),
          })
        : '',
      lib.note ? h('div', { class: 'small dbgx-notes', text: lib.note }) : '',
      h('div', {
        class: 'muted small mono',
        text: `${lib.module}  |  IN ← ${lib.readsFrom.join(', ') || '(root)'}  |  OUT → ${lib.feedsInto.join(', ') || '(terminal)'}`,
      }),
      out,
      visual,
    );
    el.dataset.search =
      `${lib.pkg} ${Object.keys(lib.packages ?? {}).join(' ')} ${lib.role} ${lib.module} ${lib.layer}`.toLowerCase();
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
    profilerSection,
    h('p', {
      class: 'muted small',
      text: 'Calls are counted by markUsed() inside each adapter entry point since page load. RUN SAMPLE uses its own instances and never touches the running game; its calls are counted as LAB.',
    }),
    body,
  );
  el.dataset.testid = 'dbg-lab';
  let timer: number | undefined;
  function stopCounts(): void {
    if (timer === undefined) return;
    window.clearInterval(timer);
    timer = undefined;
  }
  function syncCounts(): void {
    if (document.visibilityState === 'hidden') {
      stopCounts();
    } else if (timer === undefined) {
      refreshCounts();
      timer = window.setInterval(refreshCounts, 1000);
    }
  }
  const listeners = new AbortController();
  document.addEventListener('visibilitychange', syncCounts, { signal: listeners.signal });
  syncCounts();
  return {
    el,
    dispose() {
      listeners.abort();
      stopCounts();
    },
  };
};
