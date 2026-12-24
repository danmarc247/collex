/**
 * Debug tab MODELS: every enemy, boss and outpost figure with its class, its measurements and the
 * result of its checks, and the chosen one in motion at 8, 20 and 40 m.
 */
import { checkModel, type ModelCheck } from '../../view/actorReview/check';
import { slideLimit } from '../../view/actorReview/footSlide';
import { REVIEW_MODELS, type ReviewModel } from '../../view/actorReview/registry';
import { type ActorStage, createActorStage, DISTANCES } from '../../view/actorReview/stage';
import { paceFit } from '../../view/actorReview/verdict';
import { h, setText } from '../dom';
import type { DebugTabMount } from './types';
import { chip, section, toolbar } from './ui';
import './actorReview.css';

const HEADS = ['MODEL', 'CLASS', 'TRIANGLES', 'JOINTS', 'PACE', 'SLIDE', 'CHECK'] as const;
const cm = (metres: number) => (metres * 100).toFixed(1);

function slideText(model: ReviewModel, slide: number | null): string {
  if (slide === null) return '—';
  return Number.isNaN(slide) ? 'NO CONTACT' : `${cm(slide)} / ${cm(slideLimit(model.height))} CM`;
}

function createRow(model: ReviewModel, onPick: () => void) {
  const pick = h('button', { type: 'button', class: 'dbg-btn', text: model.id.replaceAll('_', ' ') });
  pick.addEventListener('click', onPick);
  const fit = paceFit(model);
  const cells = {
    tris: h('td', { text: '…' }),
    joints: h('td', { text: '…' }),
    slide: h('td', { text: '…' }),
    check: h('td', { text: 'WAITING' }),
  };
  const el = h(
    'tr',
    { 'data-model': model.id },
    h('th', { scope: 'row' }, pick),
    h('td', { text: model.cls.toUpperCase() }),
    cells.tris,
    cells.joints,
    h('td', { text: fit ? `${fit.clip} × ${fit.scale.toFixed(2)}` : '—' }),
    cells.slide,
    cells.check,
  );
  const fail = (reasons: readonly string[]) => {
    el.classList.toggle('is-bad', reasons.length > 0);
    cells.check.replaceChildren(
      ...(reasons.length ? [chip('FAIL', 'warn'), ` ${reasons.join('; ')}`] : [chip('PASS', 'type')]),
    );
  };
  return {
    el,
    pick,
    fail,
    fill({ facts, slide, fails }: ModelCheck) {
      setText(cells.tris, String(facts.tris));
      setText(cells.joints, String(facts.joints));
      setText(cells.slide, slideText(model, slide));
      fail(fails);
    },
  };
}

export const mountActorReviewTab: DebugTabMount = (ctx) => {
  let stage: ActorStage | null = null;
  let gone = false;
  let paused = false;
  const canvas = h('canvas', {
    class: 'dbgx-models-stage',
    'aria-label': 'Chosen model at 8, 20 and 40 metres',
  });
  const panes = h(
    'div',
    { class: 'dbgx-models-panes mono' },
    ...DISTANCES.map((d) => h('span', { text: `${d} M` })),
  );
  const title = h('span', {
    class: 'mono',
    'data-testid': 'dbg-models-title',
    role: 'status',
    text: 'LOADING',
  });
  const acts = h('div', { class: 'dbgx-chips', role: 'group', 'aria-label': 'Clips' });
  const status = h('span', { class: 'mono', 'data-testid': 'dbg-models-status', role: 'status' });
  const pause = h('button', { type: 'button', class: 'dbg-btn', text: 'PAUSE', 'aria-pressed': 'false' });
  pause.addEventListener('click', () => {
    paused = !paused;
    stage?.pause(paused);
    setText(pause, paused ? 'PLAY' : 'PAUSE');
    pause.setAttribute('aria-pressed', String(paused));
  });

  function listActs() {
    const names = [null, ...(stage?.now.acts ?? [])];
    acts.replaceChildren(
      ...names.map((name) => {
        const button = h('button', {
          type: 'button',
          class: 'dbg-btn',
          'data-act': name ?? 'all',
          'aria-pressed': String(name === null),
          text: name === null ? 'ALL IN TURN' : name === 'move' ? 'MOVE' : name,
        });
        button.addEventListener('click', () => {
          stage?.hold(name);
          for (const other of acts.querySelectorAll('button'))
            other.setAttribute('aria-pressed', String(other === button));
        });
        return button;
      }),
    );
  }

  async function show(model: ReviewModel) {
    setText(title, `LOADING ${model.id}`);
    try {
      await stage?.show(model);
      if (gone) return;
      for (const [id, row] of rows) row.pick.setAttribute('aria-pressed', String(id === model.id));
      setText(
        title,
        `${model.id.replaceAll('_', ' ').toUpperCase()} // ${model.height.toFixed(2)} M, ${model.speed} M/S`,
      );
      listActs();
    } catch (reason) {
      setText(title, `${model.id} failed to load`);
      ctx.log(`Model ${model.id}: ${String(reason)}`);
    }
  }

  const rows = new Map(REVIEW_MODELS.map((m) => [m.id, createRow(m, () => void show(m))]));

  /** One figure after the other, so the view stays usable meanwhile. */
  async function checkAll() {
    let bad = 0;
    for (const [i, model] of REVIEW_MODELS.entries()) {
      if (gone) return;
      setText(status, `CHECKING ${i + 1} / ${REVIEW_MODELS.length}`);
      const row = rows.get(model.id);
      try {
        const result = await checkModel(model);
        if (result.fails.length) bad += 1;
        row?.fill(result);
      } catch (reason) {
        bad += 1;
        row?.fail([`could not be checked: ${String(reason)}`]);
      }
    }
    setText(status, `${REVIEW_MODELS.length} MODELS, ${bad} FAILED`);
  }

  async function start() {
    const forced = new URLSearchParams(window.location.search).get('forceWebGL') === '1';
    const made = await createActorStage(canvas, forced);
    if (gone) return made.dispose();
    stage = made;
    const first = REVIEW_MODELS[0];
    if (first) await show(first);
    await checkAll();
  }
  start().catch((reason: unknown) => {
    setText(title, 'THE PREVIEW COULD NOT START');
    ctx.log(`Models: ${String(reason)}`);
  });

  const el = section(
    h('h4', { class: 'dbg-group-title', text: 'MODELS // CLIPS, FEET AND LIMITS' }),
    toolbar(title, pause, status),
    canvas,
    panes,
    acts,
    h(
      'table',
      { class: 'dbgx-models-table mono' },
      h('thead', {}, h('tr', {}, ...HEADS.map((text) => h('th', { scope: 'col', text })))),
      h('tbody', {}, ...[...rows.values()].map((r) => r.el)),
    ),
  );
  el.setAttribute('data-testid', 'dbg-models');
  return {
    el,
    dispose() {
      gone = true;
      stage?.dispose();
    },
  };
};
