import './controls.css';
import {
  ACTION_NAMES,
  type ActionName,
  bindingLabel,
  DEFAULT_BINDINGS,
  DEFAULT_PAD_BINDINGS,
  editBindings,
  lockedCode,
  type PadAction,
} from '../../engine/bindings';
import { captureControl, connectedPad } from '../../engine/controlCapture';
import { h, setHidden, setText } from './dom';
import { DEFAULT_SETTINGS, type HudIntents, type Settings } from './state';
import { STR } from './strings';
import { registerNavHandler } from './uiNav';

const text = STR.settings.controls;
const name = (action: ActionName) =>
  action === 'stim' ? text.stim : action === 'dodge' ? text.dodge : STR.settings.actionLabels[action];

export function createControls(intents: HudIntents) {
  const list = h('div', { class: 'opt-controls-list', 'data-testid': 'controls-bind-list' });
  const message = h('div', { role: 'status', 'aria-live': 'polite', class: 'opt-bind-message' });
  const warning = h('div', { class: 'opt-bind-warning' });
  const prompt = h('div', { role: 'group', class: 'opt-bind-confirm', hidden: true });
  const el = h('div', { class: 'opt-group opt-controls' }, message, warning, prompt, list);
  let settings = DEFAULT_SETTINGS;
  let layout: ReadonlyMap<string, string> | undefined;
  let unknown = false;
  let active = false;
  let frame = 0;
  let stop: (() => void) | undefined;
  let unregisterNav: (() => void) | undefined;
  let restore: HTMLButtonElement | undefined;
  let confirming = false;

  const label = (code: string | number) => bindingLabel(code, layout);
  function button(
    id: string,
    title: string,
    click: (b: HTMLButtonElement) => void,
    disabled = false,
    accessible = title,
  ) {
    const b = h('button', {
      type: 'button',
      class: 'btn mono',
      'data-testid': id,
      'aria-label': accessible,
      text: title,
    });
    b.disabled = disabled;
    b.addEventListener('click', () => click(b));
    return b;
  }
  function cancel() {
    stop?.();
    stop = undefined;
    confirming = false;
    prompt.replaceChildren();
    setHidden(prompt, true);
    setHidden(list, false);
    restore?.focus?.({ preventScroll: true });
    restore = undefined;
  }
  function ask(question: string, choices: [string, string, (() => void) | null][]) {
    confirming = true;
    const buttons = choices.map(([id, title, run]) =>
      button(
        `bind-${id}`,
        title,
        () => {
          if (run) run();
        },
        !run,
      ),
    );
    const dismiss = button('bind-cancel', text.cancel, cancel);
    prompt.setAttribute('aria-label', question);
    prompt.replaceChildren(h('strong', { text: question }), ...buttons, dismiss);
    setHidden(list, true);
    setHidden(prompt, false);
    dismiss.focus?.({ preventScroll: true });
  }
  function onEscape(event: KeyboardEvent) {
    if (confirming && event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel();
    }
  }
  function change<A extends ActionName, C extends string | number>(
    table: Record<A, C[]>,
    action: A,
    codes: C[],
    commit: (next: Record<A, C[]>) => void,
  ) {
    if (!codes.length) {
      setText(message, text.needsInput);
      return;
    }
    editBindings(
      table,
      action,
      codes,
      (owner, code, swap, replace) => {
        ask(`${label(code)} ${text.usedBy} ${name(owner)}`, [
          ['swap', text.swap, swap],
          ['replace', text.replace, replace],
        ]);
      },
      (next) => {
        const id = restore?.getAttribute('data-testid');
        cancel();
        commit(next);
        setText(message, `${name(action)} ${text.now} ${codes.map(label).join(' / ')}`);
        if (id)
          list.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)?.focus?.({ preventScroll: true });
      },
    );
  }
  function slots<A extends ActionName, C extends string | number>(
    action: A,
    table: Record<A, C[]>,
    pad: boolean,
    commit: (next: Record<A, C[]>) => void,
  ) {
    const group = h('div', { class: 'opt-bind-slots', 'data-pad-action': pad ? action : undefined });
    const codes = table[action];
    const start = (b: HTMLButtonElement, i: number) => {
      const again = restore === b;
      cancel();
      if (again) return;
      restore = b;
      const original = b.textContent ?? '';
      b.setAttribute('data-capturing', 'true');
      setText(b, pad ? text.padPrompt : STR.settings.pressAnyKey);
      const end = (intents.captureBinding ?? captureControl)(pad, (code) => {
        stop?.();
        stop = undefined;
        if (code === null || codes.includes(code as C)) {
          cancel();
          return;
        }
        const next = [...codes];
        next[i] = code as C;
        change(table, action, next, commit);
      });
      stop = () => {
        end();
        b.removeAttribute('data-capturing');
        setText(b, original);
      };
    };
    codes.forEach((code, i) => {
      const locked = typeof code === 'string' && lockedCode(code);
      const title = label(code);
      const prefix = `${name(action)}, ${pad ? 'pad ' : ''}${text.input} ${i + 1}: ${title}`;
      const disabled = locked || (pad && unknown);
      const slot = button(
        (pad ? 'pad-' : 'bind-') + action + (i ? `-${i}` : ''),
        title + (locked ? ` · ${text.locked}` : ''),
        (b) => start(b, i),
        disabled,
        `${prefix}, ${locked ? text.locked : text.change}`,
      );
      const remove = button(
        `${(pad ? 'remove-pad-' : 'remove-') + action}-${i}`,
        '×',
        (b) => {
          cancel();
          restore = b;
          change(
            table,
            action,
            codes.filter((c) => c !== code),
            commit,
          );
        },
        disabled,
        `${prefix}, ${text.remove}`,
      );
      group.append(h('span', { class: 'opt-bind-pair' }, slot, remove));
    });
    if (codes.length < (pad ? 2 : 3))
      group.append(
        button(
          (pad ? 'add-pad-' : 'add-') + action,
          '+',
          (b) => start(b, codes.length),
          pad && unknown,
          `${name(action)}, ${text.add}${pad ? ' (pad)' : ''}`,
        ),
      );
    return group;
  }
  function render() {
    const prior = list.contains?.(document.activeElement)
      ? document.activeElement?.getAttribute('data-testid')
      : null;
    const expanded = list.querySelector('details')?.open;
    const { bindings, padBindings } = settings;
    const rows: HTMLElement[] = [];
    const skills = h('details', {}, h('summary', { text: text.skills }));
    for (const action of ACTION_NAMES) {
      const skill = /^skill\d$/.test(action);
      const row = h(
        'div',
        { class: 'opt-bind-row', 'data-control-action': skill ? undefined : action },
        h('span', { class: 'opt-bind-label', text: name(action) }),
        slots(action, bindings, false, (next) => intents.settings({ bindings: next })),
      );
      if (action in DEFAULT_PAD_BINDINGS)
        row.append(
          slots(action as PadAction, padBindings, true, (next) => intents.settings({ padBindings: next })),
        );
      row.append(
        button(
          `reset-${action}`,
          text.reset,
          (b) => {
            cancel();
            restore = b;
            change(bindings, action, DEFAULT_BINDINGS[action], (keys) => {
              if (action in DEFAULT_PAD_BINDINGS) {
                const p = action as PadAction;
                change(padBindings, p, DEFAULT_PAD_BINDINGS[p], (pads) =>
                  intents.settings({ bindings: keys, padBindings: pads }),
                );
              } else intents.settings({ bindings: keys });
            });
          },
          false,
          `${name(action)}, ${text.reset}`,
        ),
      );
      if (skill) skills.append(row);
      else rows.push(row);
    }
    const reset = button('controls-reset-defaults', STR.settings.resetDefaults, (b) => {
      cancel();
      restore = b;
      ask(text.resetAll, [
        [
          'confirm',
          text.confirm,
          () => {
            cancel();
            intents.settings({ bindings: DEFAULT_BINDINGS, padBindings: DEFAULT_PAD_BINDINGS });
          },
        ],
      ]);
    });
    skills.open = !!expanded;
    list.replaceChildren(...rows, skills, reset);
    if (prior)
      list.querySelector<HTMLButtonElement>(`[data-testid="${prior}"]`)?.focus?.({ preventScroll: true });
    setText(warning, unknown ? text.padUnknown : '');
  }
  function poll() {
    if (!active) return;
    const pad = connectedPad();
    const unrecognised = !!pad && pad.mapping !== 'standard';
    if (unknown !== unrecognised) {
      unknown = unrecognised;
      cancel();
      render();
    }
    if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(poll);
  }
  function handleNav(action: import('../../engine/menuPad').MenuAction | null): boolean | undefined {
    if (!active) return false;
    if (stop) return true;
    if (!confirming || !action) return false;
    if (action === 'back') {
      cancel();
      return true;
    }
    const buttons = [...prompt.querySelectorAll<HTMLButtonElement>('button:not([disabled])')].filter(
      (b) => !b.hidden,
    );
    if (!buttons.length) return true;
    const cur = document.activeElement as HTMLButtonElement | null;
    const idx = cur ? buttons.indexOf(cur) : -1;
    if (action === 'activate') {
      (buttons[idx] ?? buttons[0])?.click();
      return true;
    }
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      const delta = action === 'down' || action === 'right' ? 1 : -1;
      const next = buttons[idx < 0 ? 0 : (idx + delta + buttons.length) % buttons.length];
      next?.focus({ preventScroll: true });
      return true;
    }
    return true;
  }
  let escapeKeys: AbortController | undefined;
  function show(on: boolean) {
    if (active === on) return;
    active = on;
    if (!on) {
      cancel();
      unregisterNav?.();
      unregisterNav = undefined;
      escapeKeys?.abort();
      escapeKeys = undefined;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    escapeKeys = new AbortController();
    window.addEventListener('keydown', onEscape, { capture: true, signal: escapeKeys.signal });
    unregisterNav = registerNavHandler(el, handleNav);
    render();
    poll();
    const keyboard =
      typeof navigator === 'undefined'
        ? undefined
        : (navigator as Navigator & { keyboard?: { getLayoutMap(): Promise<ReadonlyMap<string, string>> } })
            .keyboard;
    keyboard
      ?.getLayoutMap?.()
      .then((map) => {
        layout = map;
        if (active && !stop && !confirming) render();
      })
      .catch(() => {});
  }
  return {
    el,
    show,
    cancel,
    busy: () => !!stop || confirming,
    update(s: Settings) {
      const changed = settings.bindings !== s.bindings || settings.padBindings !== s.padBindings;
      settings = s;
      if (changed && active) {
        cancel();
        render();
      }
    },
  };
}
