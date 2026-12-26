/** Debug tab: Stress Benchmark Room — wave ramp, rAF sampler, 60 FPS ceiling & corner telemetry. */
import type { EnemyKind } from '../../../shared/worldVocab';
import type { Command, SceneId } from '../../../sim/world/actions';
import { h, setText } from '../dom';
import type { HudState } from '../state';
import type { DebugTabMount } from './types';
import { section, toolbar } from './ui';

export const STRESS_ARCHETYPES: readonly EnemyKind[] = ['standin', 'runner', 'enforcer', 'heretic', 'drone'];
export const [RING_BUFFER_SIZE, DEFAULT_WAVE_INTERVAL_MS, DEFAULT_MAX_ENEMIES, MAX_ENEMY_CEILING] = [
  120, 3000, 200, 400,
] as const;
export const [UI_REFRESH_INTERVAL_MS, PEAK_MIN_FPS, PEAK_MAX_P95_MS] = [250, 58, 17.5] as const;
const LOG_COLS = ['WAVE', 'SPAWNED', 'MEAN FPS', 'P95 MS', 'WORST MS', 'STATUS'] as const;
const PHASE_UI = {
  idle: ['IDLE', 'muted-chip', 'START RAMP', 'RESUME'],
  running: ['RUNNING', 'live', 'PAUSE RAMP', 'PAUSE'],
  paused: ['PAUSED', 'muted-chip', 'RESUME RAMP', 'RESUME'],
  ceiling: ['CEILING REACHED', 'type', 'START RAMP', 'RESUME'],
} as const;
const KPI_DEFS = [
  ['LIVE FPS (60F)', 'stress-fps', '—', '', ''],
  ['P95 FRAME', 'stress-p95', '—', '', ''],
  ['WORST FRAME', 'stress-worst', '—', '', ''],
  ['ACTIVE WAVE', 'stress-wave', 'W0', '', ''],
  ['ENEMIES ALIVE', 'stress-enemies', '0 / 0', '', ''],
  ['60 FPS PEAK CEILING', 'stress-peak', '0', 'peak', ''],
  ['DRAW CALLS / TRIS', '', '—', '', 'stress-render'],
  ['VRAM / SCALE', 'stress-gpu', 'SCALE 100%', '', 'stress-gpu-card'],
] as const;
type BenchPhase = keyof typeof PHASE_UI;

export interface SpawnBatchEntry {
  readonly kind: EnemyKind;
  readonly count: number;
  readonly radius: number;
  readonly elite: boolean;
}
export type FrameMetrics = Record<
  'liveFps' | 'p95Ms' | 'worstMs' | 'fps1s' | 'p95_1s' | 'window1sMs' | 'samples',
  number
>;
export interface RenderTelemetry {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly enemies?: number;
  readonly backend?: 'webgpu' | 'webgl2' | string;
  readonly geometries?: number;
  readonly textures?: number;
  readonly adaptiveScale?: number;
}
export interface StressBenchDeps {
  readonly now?: () => number;
  readonly requestFrame?: (cb: FrameRequestCallback) => number;
  readonly cancelFrame?: (id: number) => void;
  readonly getSearch?: () => string;
  readonly navigate?: (url: string) => void;
  readonly readRenderStats?: () => RenderTelemetry | null;
  readonly onCloseOverlay?: () => void;
  readonly floatingHost?: () => HTMLElement | null;
}
function sortP95(arr: Float64Array, n: number): number {
  for (let i = 1; i < n; i++) {
    const v = arr[i] ?? 0;
    let j = i - 1;
    for (; j >= 0 && (arr[j] ?? 0) > v; j--) arr[j + 1] = arr[j] ?? 0;
    arr[j + 1] = v;
  }
  return n > 0 ? (arr[Math.min(n - 1, Math.ceil(n * 0.95) - 1)] ?? 0) : 0;
}
export function createFrameSampler(capacity = RING_BUFFER_SIZE) {
  const [ring, scratch] = [new Float64Array(capacity), new Float64Array(capacity)];
  let [writeIdx, count] = [0, 0];
  const atBack = (k: number) => ring[(writeIdx - 1 - k + capacity) % capacity] ?? 0;
  return {
    push(dtMs: number): void {
      if (!(dtMs > 0) || dtMs > 2000) return;
      ring[writeIdx] = dtMs;
      writeIdx = (writeIdx + 1) % capacity;
      if (count < capacity) count++;
    },
    computeInto(out: FrameMetrics): void {
      if (count === 0) {
        out.liveFps = out.p95Ms = out.worstMs = out.fps1s = out.p95_1s = out.window1sMs = out.samples = 0;
        return;
      }
      const n60 = Math.min(count, 60);
      let [sum60, wMs, wCount] = [0, 0, 0];
      for (let i = 0; i < count; i++) {
        const dt = atBack(i);
        if (i < n60) sum60 += dt;
        if (wMs < 1000) {
          scratch[wCount++] = dt;
          wMs += dt;
        }
      }
      out.liveFps = sum60 > 0 ? (1000 * n60) / sum60 : 0;
      out.window1sMs = wMs;
      out.fps1s = wMs > 0 ? (1000 * wCount) / wMs : 0;
      out.p95_1s = sortP95(scratch, wCount);
      for (let i = 0; i < count; i++) scratch[i] = ring[i] ?? 0;
      out.p95Ms = sortP95(scratch, count);
      out.worstMs = scratch[count - 1] ?? 0;
      out.samples = count;
    },
    reset(): void {
      ring.fill(0);
      scratch.fill(0);
      writeIdx = count = 0;
    },
  };
}
export function buildMixedEnemyBatch(totalCount: number, waveIndex: number): readonly SpawnBatchEntry[] {
  const clamped = Math.max(0, Math.trunc(totalCount));
  if (clamped === 0) return [];
  const n = STRESS_ARCHETYPES.length;
  const eliteIdx = (((waveIndex - 1) % n) + n) % n;
  const batch: SpawnBatchEntry[] = [];
  let elitesLeft = Math.floor(clamped * 0.2);
  for (let i = 0; i < n; i++) {
    const kIdx = (eliteIdx + i) % n;
    const base = Math.floor(clamped / n) + (i < clamped % n ? 1 : 0);
    if (base <= 0) continue;
    const kind = STRESS_ARCHETYPES[kIdx] ?? 'standin';
    const radius = 5 + (kIdx % 3) * 1.5;
    const eCount = Math.min(base, elitesLeft);
    if (eCount > 0) {
      batch.push({ kind, count: eCount, radius, elite: true });
      elitesLeft -= eCount;
    }
    if (base > eCount) batch.push({ kind, count: base - eCount, radius, elite: false });
  }
  return batch;
}

const num = (v: unknown) => (typeof v === 'number' ? v : undefined);
function defaultRenderStats(): RenderTelemetry | null {
  const g = typeof window !== 'undefined' ? window.__game : undefined;
  if (!g?.ready || typeof g.snapshot !== 'function') return null;
  try {
    const s = g.snapshot() as unknown as Record<string, unknown>;
    if (typeof s.drawCalls !== 'number' || typeof s.triangles !== 'number') return null;
    return {
      drawCalls: s.drawCalls,
      triangles: s.triangles,
      enemies: num(s.enemies),
      backend: typeof s.backend === 'string' ? s.backend : undefined,
      geometries: num(s.geometries),
      textures: num(s.textures),
      adaptiveScale: num(s.adaptiveScale),
    };
  } catch {
    return null;
  }
}
const resolveBackend = (r: RenderTelemetry | null, q: string) => {
  if (r?.backend) return r.backend === 'webgpu' ? 'WebGPU' : r.backend === 'webgl2' ? 'WebGL 2' : r.backend;
  if (new URLSearchParams(q).get('forceWebGL') === '1') return 'WebGL 2';
  return typeof navigator !== 'undefined' && 'gpu' in navigator ? 'WebGPU' : 'WebGL 2';
};
const fmtScale = (s?: number) => `${Math.round((Number.isFinite(s) ? (s as number) : 1) * 100)}%`;
const fmtMem = (r: RenderTelemetry | null) =>
  typeof r?.geometries === 'number' || typeof r?.textures === 'number'
    ? `G ${r.geometries ?? '—'} · T ${r.textures ?? '—'}`
    : '';
const isCombat = (id?: string | null) =>
  id === 'reference' || id === 'tenement' || id === 'foundry' || id === 'stacks';
const fmtTris = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(Math.round(n)));
const detach = (el: HTMLElement) => (el.remove ? el.remove() : el.parentElement?.removeChild?.(el));
const btn = (text: string, onClick: () => void, cls = '', id?: string) => {
  const b = h('button', { type: 'button', class: `dbg-btn ${cls}`.trim(), 'data-testid': id, text });
  b.addEventListener('click', onClick);
  return b;
};
const bound = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, init: string, id?: string) => {
  const el = h(tag, { class: cls, text: init, 'data-testid': id });
  let last = init;
  return {
    el,
    set: (s: string) => {
      if (s === last) return;
      last = s;
      setText(el, s);
    },
  };
};
const selectBox = (
  vals: readonly number[],
  def: number,
  id: string,
  sfx: string,
  onVal: (n: number) => void,
) => {
  const mk = (v: number) =>
    h('option', { value: String(v), text: `${sfx ? v / 1000 : v}${sfx}`, selected: v === def });
  const sel = h(
    'select',
    { class: 'dbgx-select mono', 'data-testid': id, 'aria-label': id },
    ...vals.map(mk),
  );
  sel.value = String(def);
  sel.addEventListener('change', () => onVal(Number.parseInt(sel.value, 10)));
  return sel;
};

export function createStressBenchTabMount(deps: StressBenchDeps = {}): DebugTabMount {
  const w = () => (typeof window !== 'undefined' ? window : undefined);
  const d = () => (typeof document !== 'undefined' ? document : undefined);
  const now = deps.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const req = deps.requestFrame ?? ((cb: FrameRequestCallback) => w()?.requestAnimationFrame?.(cb) ?? 0);
  const cancel = deps.cancelFrame ?? ((id: number) => w()?.cancelAnimationFrame?.(id));
  const search = deps.getSearch ?? (() => w()?.location?.search ?? '');
  const nav = deps.navigate ?? ((u: string) => w()?.location?.assign(u));
  const readRender = deps.readRenderStats ?? defaultRenderStats;
  const host = deps.floatingHost ?? (() => d()?.querySelector?.<HTMLElement>('.hud') ?? d()?.body ?? null);
  return (ctx) => {
    const sampler = createFrameSampler(RING_BUFFER_SIZE);
    const m = { liveFps: 0, p95Ms: 0, worstMs: 0, fps1s: 0, p95_1s: 0, window1sMs: 0, samples: 0 };
    const c = { wave: 0, ms: 0, worst: 0, logged: 0, spawned: 0, peak: 0, sustain: 0, tracked: 0 };
    const fl = { disposed: false, god: false, fresh: false };
    let intervalMs: number = DEFAULT_WAVE_INTERVAL_MS;
    let cap: number = DEFAULT_MAX_ENEMIES;
    let lastUi = -Infinity;
    let phase: BenchPhase = 'idle';
    let rafId: number | null = null;
    let lastFrameMs: number | null = null;
    let hudAlive: number | null = null;
    let areaId: SceneId | null = null;
    let flow: HudState['flow'] | null = null;
    let render: RenderTelemetry | null = readRender();
    const click = (msg?: string) => {
      if (msg) ctx.log(msg);
      ctx.intents?.uiSound('click');
    };
    const sendCmd = (cmd: Extract<Command, { type: 'spawn_enemy' | 'clear_enemies' }>) =>
      ctx.intents?.debugAction ? ctx.intents.debugAction(cmd) : ctx.intents?.command?.(cmd);
    const enableGod = () => {
      ctx.intents?.command?.({ type: 'god_mode', on: true });
      const dbg = ctx.intents?.debugAction;
      if (!fl.god && dbg && /disabled/i.test(dbg({ type: 'toggle_god' }))) dbg({ type: 'toggle_god' });
      fl.god = true;
    };
    const alive = () =>
      render?.enemies ?? (fl.fresh && hudAlive !== null ? hudAlive : Math.max(hudAlive ?? 0, c.spawned));
    const stopRaf = () => {
      if (rafId !== null) cancel(rafId);
      rafId = lastFrameMs = null;
    };
    const resetState = () => {
      sampler.reset();
      phase = 'idle';
      c.wave = c.ms = c.worst = c.logged = c.spawned = c.peak = c.sustain = c.tracked = 0;
      fl.god = fl.fresh = false;
    };
    const schedule = () => {
      if (!fl.disposed && rafId === null) rafId = req(onFrame);
    };
    const initB = resolveBackend(render, search());
    const status = bound('span', 'dbgx-chip muted-chip', 'IDLE');
    const backend = bound('span', 'dbgx-chip muted-chip', initB, 'stress-backend');
    const area = bound('span', 'mono small', 'ARENA READY');
    const emptyRow = h('tr', { class: 'dbgx-stress-empty' }, h('td', { colspan: 6, text: 'No waves yet.' }));
    const logBody = h('tbody', {}, emptyRow);
    const kpis = KPI_DEFS.map(([lbl, tid, init, cls, cid]) => {
      const v = bound('strong', 'mono', init, tid || undefined);
      const attrs = { class: `dbgx-stress-kpi ${cls}`.trim(), 'data-testid': cid || undefined };
      return { card: h('div', attrs, h('span', { class: 'mono', text: lbl }), v.el), set: v.set };
    });
    if (kpis[6]) kpis[6].card.hidden = render === null;
    const fStatus = bound('span', 'dbgx-chip live', 'RUNNING');
    const fBackend = bound('span', 'dbgx-chip muted-chip', initB, 'stress-float-backend');
    const fWave = bound('span', 'mono', 'W0 · 0 ALIVE');
    const fFps = bound('div', 'mono dbgx-stress-fline', 'FPS — | P95 — | MAX —');
    const fPeak = bound('div', 'mono dbgx-stress-fpeak', '60 FPS PEAK: 0 · SCALE 100%');
    const fRender = bound('div', 'mono dbgx-stress-fline', '');
    fRender.el.hidden = true;
    const logWave = (wNum: number, sp: number, fps: number, p95: number, worst: number) => {
      if (c.logged++ === 0) detach(emptyRow);
      const ok = fps >= PEAK_MIN_FPS && p95 <= PEAK_MAX_P95_MS;
      const f = (v: number) => (v > 0 ? v.toFixed(1) : '—');
      const tds = [`W${wNum}`, String(sp), f(fps), f(p95), f(worst)].map((t) => h('td', { text: t }));
      const b = h('span', { class: `dbgx-chip ${ok ? 'live' : 'warn'}`, text: ok ? '60 FPS OK' : 'DROPPED' });
      logBody.append(h('tr', { 'data-testid': 'stress-wave-row' }, ...tds, h('td', {}, b)));
    };
    const spawnWave = () => {
      const rem = Math.min(cap, MAX_ENEMY_CEILING) - c.spawned;
      if (rem <= 0) {
        phase = 'ceiling';
        return;
      }
      recordSpawn(Math.min(10, rem), ++c.wave, `Stress wave ${c.wave}`);
      c.ms = c.worst = 0;
    };
    function recordSpawn(count: number, waveIdx: number, prefix: string): void {
      let added = 0;
      for (const e of buildMixedEnemyBatch(count, waveIdx)) {
        sendCmd({ type: 'spawn_enemy', ...e });
        added += e.count;
      }
      c.spawned += added;
      fl.fresh = false;
      c.sustain = 0;
      c.tracked = alive();
      ctx.log(`${prefix}: +${added} mixed enemies (total ${c.spawned})`);
    }
    function flushUi(ts: number): void {
      lastUi = ts;
      render = readRender();
      sampler.computeInto(m);
      const cur = alive();
      const ok = m.samples > 0;
      const bLabel = resolveBackend(render, search());
      backend.set(bLabel);
      fBackend.set(bLabel);
      backend.el.className =
        fBackend.el.className = `dbgx-chip ${bLabel === 'WebGPU' ? 'live' : 'muted-chip'}`;
      kpis[0]?.set(ok ? `${m.liveFps.toFixed(1)} FPS` : '—');
      kpis[1]?.set(ok ? `${m.p95Ms.toFixed(1)} ms` : '—');
      kpis[2]?.set(ok ? `${m.worstMs.toFixed(1)} ms` : '—');
      kpis[3]?.set(`W${c.wave}`);
      kpis[4]?.set(`${cur} / ${c.spawned}`);
      kpis[5]?.set(String(c.peak));
      const scale = fmtScale(render?.adaptiveScale);
      const mem = fmtMem(render);
      kpis[7]?.set(mem ? `${mem} · ${scale}` : `SCALE ${scale}`);
      if (render) {
        kpis[6]?.set(`${render.drawCalls} / ${fmtTris(render.triangles)}`);
        fRender.set(`DRAWS ${render.drawCalls} | TRIS ${fmtTris(render.triangles)}${mem ? ` | ${mem}` : ''}`);
      }
      if (kpis[6]) kpis[6].card.hidden = render === null;
      fRender.el.hidden = render === null;
      el.setAttribute('data-bench-running', phase !== 'idle' ? 'true' : 'false');
      floatCard.hidden = phase === 'idle';
      const [label, chipKind, btnText, floatText] = PHASE_UI[phase];
      status.set(label);
      fStatus.set(label);
      status.el.className = fStatus.el.className = `dbgx-chip ${chipKind}`;
      setText(toggleBtn, btnText);
      setText(fToggle, floatText);
      toggleBtn.className = fToggle.className = `dbg-btn ${phase === 'running' ? 'danger' : 'accent'}`;
      fWave.set(`W${c.wave} · ${cur} ALIVE`);
      fFps.set(
        ok
          ? `FPS ${m.liveFps.toFixed(1)} | P95 ${m.p95Ms.toFixed(1)}ms | MAX ${m.worstMs.toFixed(1)}ms`
          : 'FPS — | P95 — | MAX —',
      );
      fPeak.set(`60 FPS PEAK: ${c.peak} · SCALE ${scale}`);
    }
    function onFrame(ts: number): void {
      rafId = null;
      if (fl.disposed || phase === 'idle') return;
      const dt = lastFrameMs === null ? 0 : ts - lastFrameMs;
      lastFrameMs = ts;
      if (dt > 0 && dt <= 2000) {
        sampler.push(dt);
        if (dt > c.worst) c.worst = dt;
        const cur = alive();
        if (cur > c.tracked) {
          c.sustain = 0;
          c.tracked = cur;
        } else c.sustain += dt;
        if (cur > 0 && c.sustain >= 1000) {
          sampler.computeInto(m);
          if (m.window1sMs >= 1000 && m.fps1s >= PEAK_MIN_FPS && m.p95_1s <= PEAK_MAX_P95_MS && cur > c.peak)
            c.peak = cur;
        }
        if (phase === 'running') {
          c.ms += dt;
          if (c.ms >= intervalMs) {
            sampler.computeInto(m);
            logWave(c.wave, c.spawned, m.liveFps, m.p95Ms, Math.max(m.worstMs, c.worst));
            spawnWave();
          }
        }
      }
      if (ts - lastUi >= UI_REFRESH_INTERVAL_MS) flushUi(ts);
      schedule();
    }
    function startOrResume(): void {
      if (phase === 'running') return;
      const fresh = phase === 'idle';
      phase = 'running';
      enableGod();
      if (fresh) spawnWave();
      lastFrameMs = now();
      flushUi(lastFrameMs);
      schedule();
      click();
    }
    const toggleRamp = () => {
      if (phase !== 'running') return startOrResume();
      phase = 'paused';
      flushUi(now());
      click('Stress ramp paused');
    };
    const burst = () => {
      enableGod();
      recordSpawn(20, c.wave + 1, 'Stress burst');
      if (phase === 'idle') {
        phase = 'paused';
        lastFrameMs = now();
        schedule();
      }
      flushUi(now());
      click();
    };
    const reset = () => {
      stopRaf();
      sendCmd({ type: 'clear_enemies' });
      resetState();
      logBody.replaceChildren(emptyRow);
      flushUi(now());
      click('Stress benchmark reset');
    };
    const enterRoom = () => {
      const sp = new URLSearchParams(search());
      if (areaId !== null ? flow === 'playing' && isCombat(areaId) : isCombat(sp.get('scene')))
        return startOrResume();
      const next = new URLSearchParams({ scene: 'reference', stressBench: '1' });
      if (sp.get('forceWebGL') === '1') next.set('forceWebGL', '1');
      nav(`${(import.meta.env?.BASE_URL as string | undefined) ?? '/'}?${next.toString()}`);
    };
    const closeOverlay = () => {
      el.dispatchEvent(new CustomEvent('collex:debug-close', { bubbles: true }));
      deps.onCloseOverlay?.();
      click();
    };
    const toggleBtn = btn('START RAMP', toggleRamp, 'accent', 'stress-toggle-ramp');
    const fToggle = btn('PAUSE', toggleRamp, 'accent');
    const fHead = h('div', { class: 'dbgx-stress-fhead' }, fStatus.el, fBackend.el, fWave.el);
    const fBtns = [fToggle, btn('+20', burst, 'danger'), btn('RESET', reset)];
    const fActs = h('div', { class: 'dbgx-stress-factions' }, ...fBtns);
    const fKids = [fHead, fFps.el, fPeak.el, fRender.el, fActs];
    const floatCard = h(
      'aside',
      { class: 'dbgx-stress-float', 'data-testid': 'stress-floating-card' },
      ...fKids,
    );
    floatCard.hidden = true;
    host()?.append(floatCard);
    const onInt = (v: number) => {
      if (Number.isFinite(v) && v >= 1000) intervalMs = v;
    };
    const onCap = (v: number) => {
      if (!Number.isFinite(v) || v <= 0) return;
      cap = Math.min(MAX_ENEMY_CEILING, v);
      if (phase === 'ceiling' && c.spawned < cap) phase = 'running';
    };
    const intSel = selectBox([2000, 3000, 5000], DEFAULT_WAVE_INTERVAL_MS, 'stress-interval', 's', onInt);
    const capSel = selectBox([50, 100, 150, 200, 300, 400], DEFAULT_MAX_ENEMIES, 'stress-ceiling', '', onCap);
    const thead = h('thead', {}, h('tr', {}, ...LOG_COLS.map((t) => h('th', { text: t }))));
    const lbl = (text: string) => h('span', { class: 'mono small', text });
    const btns = [
      btn('ENTER BENCHMARK ROOM', enterRoom, 'accent', 'stress-enter-room'),
      toggleBtn,
      btn('+20 BURST', burst, 'danger', 'stress-burst-btn'),
      btn('RESET', reset, '', 'stress-reset-btn'),
      btn('CLOSE OVERLAY', closeOverlay, '', 'stress-close-overlay'),
    ];
    const el = section(
      h('h4', { class: 'dbg-group-title', text: 'STRESS BENCHMARK ROOM · PROGRESSIVE WAVE PRESSURE' }),
      h('div', { class: 'dbg-card-head' }, status.el, backend.el, area.el),
      h('div', { class: 'dbg-grid' }, ...btns),
      toolbar(lbl('WAVE INTERVAL'), intSel, lbl('ENEMY CEILING'), capSel),
      h('div', { class: 'dbgx-stress-grid' }, ...kpis.map((k) => k.card)),
      h('h4', { class: 'dbg-group-title', text: 'WAVE PRESSURE LOG' }),
      h('table', { class: 'dbgx-stress-table mono', 'data-testid': 'stress-wave-log' }, thead, logBody),
    );
    el.setAttribute('data-testid', 'dbg-stress-bench');
    el.setAttribute('data-bench-running', 'false');
    if (new URLSearchParams(search()).get('stressBench') === '1') startOrResume();
    else flushUi(now());
    return {
      el,
      update(s: HudState): void {
        if (fl.disposed) return;
        [areaId, flow, fl.fresh] = [s.scene, s.flow, true];
        const dots = s.dots.reduce((n, it) => n + (it.kind === 'enemy' || it.kind === 'elite' ? 1 : 0), 0);
        hudAlive = Math.max(dots, s.enemyBars?.length ?? 0);
        const ok = s.flow === 'playing' && isCombat(s.scene);
        area.set(
          ok ? `ARENA READY (${s.place || s.scene.toUpperCase()})` : 'OUTPOST — CLICK ENTER BENCHMARK ROOM',
        );
      },
      dispose(): void {
        if (fl.disposed) return;
        fl.disposed = true;
        stopRaf();
        resetState();
        el.setAttribute('data-bench-running', 'false');
        floatCard.hidden = true;
        detach(floatCard);
      },
    };
  };
}

export const mountStressBenchTab: DebugTabMount = createStressBenchTabMount();
