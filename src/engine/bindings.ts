import { z } from 'zod';
/**
 * Devices to raw intents. One action map: the game turns these intents into simulation
 * actions; no other module reads keys. Bindings are data so they can be remapped and saved.
 */
export type ActionName =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'attack'
  | 'dodge'
  | 'standGround'
  | 'interact'
  | 'stim'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'skill4'
  | 'inventory'
  | 'camLeft'
  | 'camRight'
  | 'pause';

export type Bindings = Record<ActionName, string[]>;

export const ACTION_NAMES: readonly ActionName[] = [
  'up',
  'down',
  'left',
  'right',
  'attack',
  'dodge',
  'standGround',
  'interact',
  'stim',
  'skill1',
  'skill2',
  'skill3',
  'skill4',
  'inventory',
  'camLeft',
  'camRight',
  'pause',
];

/** Keys are KeyboardEvent.code values; Mouse0..2 are mouse buttons. */
export const DEFAULT_BINDINGS: Bindings = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  attack: ['Mouse0', 'KeyJ'],
  dodge: ['Space'],
  standGround: ['ShiftLeft'],
  interact: ['KeyF', 'KeyE'],
  stim: ['KeyQ'],
  skill1: ['Digit1'],
  skill2: ['Digit2'],
  skill3: ['Digit3'],
  skill4: ['Digit4'],
  inventory: ['KeyI'],
  camLeft: ['KeyZ'],
  camRight: ['KeyX'],
  pause: ['Escape'],
};

/** Merges optional partial keybind overrides over `DEFAULT_BINDINGS`, returning a fresh `Bindings` copy. */
export function mergeBindings(
  overrides?: Partial<Record<ActionName, readonly string[]>> | Record<string, readonly string[]>,
): Bindings {
  const merged = {} as Bindings;
  for (const action of ACTION_NAMES) {
    const custom = overrides?.[action];
    if (Array.isArray(custom) && custom.length > 0) {
      merged[action] = [...custom];
    } else {
      merged[action] = [...DEFAULT_BINDINGS[action]];
    }
  }
  return merged;
}

/** The action that a key belongs to, or undefined for a free key. */
export function actionOfKey(bindings: Bindings, code: string): ActionName | undefined {
  return ACTION_NAMES.find((action) => bindings[action].includes(code));
}

export const DEFAULT_PAD_BINDINGS = {
  attack: [0, 7],
  dodge: [1, 4],
  interact: [2],
  stim: [3, 5],
  inventory: [8],
  camLeft: [14],
  camRight: [15],
};
export type PadBindings = typeof DEFAULT_PAD_BINDINGS;
export type PadAction = keyof PadBindings;
export const PAD_ACTIONS = Object.keys(DEFAULT_PAD_BINDINGS) as PadAction[];

const keyboardCode = z
  .string()
  .regex(
    /^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1\d|2[0-4])|Mouse[0-4]|Arrow(?:Left|Right|Up|Down)|(?:Alt|Control|Shift|Meta)(?:Left|Right)|Numpad(?:[0-9]|Add|Subtract|Multiply|Divide|Enter|Decimal|Equal|Comma)|Space|Enter|Escape|Tab|Backspace|Delete|Insert|Home|End|PageUp|PageDown|CapsLock|NumLock|ScrollLock|Pause|PrintScreen|ContextMenu|Backquote|Backslash|BracketLeft|BracketRight|Comma|Equal|Minus|Period|Quote|Semicolon|Slash|IntlBackslash|IntlRo|IntlYen)$/,
  );
const keys = z.array(keyboardCode).min(1).max(3);
const buttons = z
  .array(
    z
      .number()
      .int()
      .min(0)
      .max(15)
      .refine((i) => i !== 9),
  )
  .min(1)
  .max(2);
export function lockedCode(code: string): boolean {
  return code === 'Escape' || /^Mouse[012]$/.test(code);
}
export function parseBindings(value: unknown): Bindings {
  const rows = z.record(z.string(), z.unknown()).catch({}).parse(value);
  const result = mergeBindings();
  for (const action of ACTION_NAMES) {
    const parsed = keys.safeParse(rows[action]);
    if (!parsed.success) continue;
    const codes = parsed.data;
    if (codes.some((c) => lockedCode(c) && !DEFAULT_BINDINGS[action].includes(c))) continue;
    if (action === 'pause' && !codes.includes('Escape')) continue;
    result[action] = [...new Set(codes)];
  }
  if (!keys.safeParse(rows.standGround).success) {
    // Migrate old layouts once. Current layouts carry their own standGround binding.
    if (result.inventory.join() === 'KeyI,Tab') result.inventory = ['KeyI'];
    const others = ACTION_NAMES.filter((a) => a !== 'standGround' && a !== 'dodge').flatMap((a) => result[a]);
    const taken = new Set(others);
    result.dodge = result.dodge.filter((c) => c !== 'ShiftLeft');
    for (const c of result.dodge) taken.add(c);
    // More candidates than the maximum number of keys on the other rows.
    const extra = Array.from({ length: 24 }, (_, i) => `F${i + 1}`);
    const spare = (preferred: string[]) => {
      const key = [
        ...preferred,
        ...extra,
        ...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', (c) => `Key${c}`),
      ].find((c) => !taken.has(c));
      if (!key) throw new Error('No unused key for legacy controls');
      taken.add(key);
      return [key];
    };
    if (!result.dodge.length) result.dodge = spare(['Space', 'KeyR', 'KeyL', 'KeyH', 'KeyY']);
    if (taken.has('ShiftLeft')) result.standGround = spare(['ShiftRight', 'ControlLeft', 'KeyH', 'KeyY']);
  }
  return result;
}

export function parsePadBindings(value: unknown): PadBindings {
  const rows = z.record(z.string(), z.unknown()).catch({}).parse(value);
  // A complete, conflict-free layout is already resolved. Replaying it as partial
  // edits can displace buttons that belong to rows we have not read yet.
  const complete = structuredClone(DEFAULT_PAD_BINDINGS);
  const validLayout = PAD_ACTIONS.every((action) => {
    const row = buttons.safeParse(rows[action]);
    if (!row.success) return false;
    complete[action] = [...new Set(row.data)];
    return true;
  });
  if (validLayout) {
    const assigned = Object.values(complete).flat();
    if (new Set(assigned).size === assigned.length) return complete;
  }
  const result = structuredClone(DEFAULT_PAD_BINDINGS);
  for (const action of PAD_ACTIONS) {
    const parsed = buttons.safeParse(rows[action]);
    if (!parsed.success) continue;
    const next = [...new Set(parsed.data)];
    if (next.join() === DEFAULT_PAD_BINDINGS[action].join()) continue;
    // A partial remap can take a default button. Swap only if its owner would be stranded.
    const spare = result[action].filter((i) => !next.includes(i));
    const changes = new Map<PadAction, number[]>();
    let valid = true;
    for (const other of PAD_ACTIONS) {
      if (other === action || !result[other].some((i) => next.includes(i))) continue;
      const keep = result[other].filter((i) => !next.includes(i));
      if (!keep.length) {
        const replacement = spare.shift();
        if (replacement === undefined) {
          valid = false;
          break;
        }
        keep.push(replacement);
      }
      changes.set(other, keep);
    }
    if (!valid) continue;
    for (const [owner, indices] of changes) result[owner] = indices;
    result[action] = next;
  }
  return result;
}

export function bindableKey(code: string): boolean {
  return keyboardCode.safeParse(code).success && !lockedCode(code);
}

/** Resolve one edit at a time. Resetting several slots can displace several owners. */
export function editBindings<A extends string, C extends number | string>(
  table: Record<A, C[]>,
  action: NoInfer<A>,
  desired: C[],
  conflict: (owner: A, code: C, swap: (() => void) | null, replace: (() => void) | null) => void,
  commit: (result: Record<A, C[]>) => void,
): void {
  if (!desired.length || new Set(desired).size !== desired.length) return;
  const spare = table[action].filter((code) => !desired.includes(code));
  const result: Record<A, C[]> = { ...table, [action]: desired };
  const owners = Object.keys(table) as A[];
  function resolve(): void {
    for (const owner of owners) {
      if (owner === action) continue;
      const codes = result[owner];
      const index = codes.findIndex((code) => desired.includes(code));
      if (index < 0) continue;
      const remove = () => {
        result[owner] = codes.filter((_, i) => i !== index);
        resolve();
      };
      const swap = () => {
        const replacement = spare.shift();
        if (replacement === undefined) {
          remove();
          return;
        }
        result[owner] = codes.map((code, i) => (i === index ? replacement : code));
        resolve();
      };
      conflict(
        owner,
        codes[index] as C,
        spare.length || codes.length > 1 ? swap : null,
        codes.length > 1 ? remove : null,
      );
      return;
    }
    commit(result);
  }
  resolve();
}

const padNames = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'Back',
  'Start',
  'LS',
  'RS',
  '↑',
  '↓',
  '←',
  '→',
];
export function bindingLabel(code: string | number, layout?: ReadonlyMap<string, string>) {
  if (typeof code === 'number') return `Pad ${padNames[code]}`;
  if (code.startsWith('Key')) return layout?.get(code)?.toUpperCase() || code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Mouse')) return `Mouse ${Number(code.slice(5)) + 1}`;
  return code.replace(
    /(Shift|Control|Alt|Meta)(Left|Right)$/,
    (_, key, side) => `${key} (${side.toLowerCase()})`,
  );
}
