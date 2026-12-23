/**
 * Runtime UI skin registry supporting built-in skins (`industrial-noir`,
 * `high-contrast-telemetry`) and runtime custom themes via CSS custom property
 * overrides on `document.documentElement`.
 */

export type UiSkinId = 'industrial-noir' | 'high-contrast-telemetry' | (string & {});

export interface UiSkinDefinition {
  readonly id: UiSkinId;
  readonly label: string;
  readonly description: string;
  /** Optional CSS custom properties (e.g. `--ui-accent-primary`) applied on `:root` when active. */
  readonly tokens?: Readonly<Record<string, string>>;
}

export const DEFAULT_UI_SKIN: UiSkinId = 'industrial-noir';

const BUILTIN_SKINS: readonly UiSkinDefinition[] = [
  {
    id: 'industrial-noir',
    label: 'Industrial Noir',
    description: 'Clinical monochrome telemetry matrix (default).',
  },
  {
    id: 'high-contrast-telemetry',
    label: 'High-Contrast Telemetry',
    description: 'WCAG AAA contrast ink, crisp borders, and thicker focus rings.',
  },
];

const BUILTIN_IDS = new Set<string>(BUILTIN_SKINS.map((s) => s.id));
const registry = new Map<string, UiSkinDefinition>(BUILTIN_SKINS.map((s) => [s.id, s]));
const appliedCustomProps = new WeakMap<Document, Set<string>>();

let skins: readonly UiSkinDefinition[] = Object.freeze([...registry.values()]);
const appliedSkin = new WeakMap<HTMLElement, UiSkinDefinition>();

let activeSkinId: string = DEFAULT_UI_SKIN;

function getTargetDocument(doc?: Document): Document | null {
  if (doc) return doc;
  return typeof document !== 'undefined' ? document : null;
}

function clearCustomTokenOverrides(doc: Document): void {
  const props = appliedCustomProps.get(doc);
  if (!props || props.size === 0) return;
  const style = doc.documentElement?.style;
  if (style && typeof style.removeProperty === 'function') {
    for (const prop of props) {
      style.removeProperty(prop);
    }
  }
  props.clear();
}

function applyCustomTokenOverrides(doc: Document, tokens?: Readonly<Record<string, string>>): void {
  clearCustomTokenOverrides(doc);
  if (!tokens) return;
  const style = doc.documentElement?.style;
  if (!style || typeof style.setProperty !== 'function') return;
  let props = appliedCustomProps.get(doc);
  if (!props) {
    props = new Set<string>();
    appliedCustomProps.set(doc, props);
  }
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith('--')) continue;
    style.setProperty(key, value);
    props.add(key);
  }
}

/** Resolves any skin id to a registered skin id, falling back to `DEFAULT_UI_SKIN`. */
export function resolveSkinId(id: string | null | undefined): string {
  if (typeof id === 'string' && id.length > 0 && registry.has(id)) {
    return id;
  }
  return DEFAULT_UI_SKIN;
}

/** Lists all currently registered skins (built-ins followed by custom skins). */
export function listUiSkins(): readonly UiSkinDefinition[] {
  return skins;
}

/** Returns the currently active skin id (reading `document.documentElement.dataset.uiSkin` when available). */
export function getActiveUiSkin(doc?: Document): string {
  const targetDoc = getTargetDocument(doc);
  const attr = targetDoc?.documentElement?.dataset?.uiSkin;
  if (typeof attr === 'string' && attr.length > 0 && registry.has(attr)) {
    return attr;
  }
  return resolveSkinId(activeSkinId);
}

/**
 * Registers a custom UI skin at runtime. Returns an unregister callback that removes
 * the custom skin and falls back to `DEFAULT_UI_SKIN` if it was active.
 */
export function registerUiSkin(def: UiSkinDefinition): () => void {
  const id = typeof def.id === 'string' ? def.id.trim() : '';
  if (!id) {
    throw new Error('UI skin id must be a non-empty string');
  }
  const normalized: UiSkinDefinition = {
    id,
    label: def.label || id,
    description: def.description ?? '',
    ...(def.tokens ? { tokens: { ...def.tokens } } : {}),
  };
  registry.set(id, normalized);
  skins = Object.freeze([...registry.values()]);

  // If this skin is currently active, refresh its custom token overrides immediately.
  if (activeSkinId === id) applyUiSkin(id);

  return () => {
    if (BUILTIN_IDS.has(id)) return;
    if (registry.get(id) !== normalized) return;
    registry.delete(id);
    skins = Object.freeze([...registry.values()]);
    if (activeSkinId === id) {
      applyUiSkin(DEFAULT_UI_SKIN);
    }
  };
}

/**
 * Applies a skin by id to `document.documentElement.dataset.uiSkin` and injects any
 * custom CSS custom property overrides. Unknown ids safely fall back to `industrial-noir`.
 */
export function applyUiSkin(id: string | null | undefined, doc?: Document): string {
  const resolved = resolveSkinId(id);
  activeSkinId = resolved;
  const def = registry.get(resolved);
  const targetDoc = getTargetDocument(doc);
  const root = targetDoc?.documentElement;
  if (targetDoc && root && def) {
    if (appliedSkin.get(root) === def && root.dataset?.uiSkin === resolved) return resolved;
    if (root.dataset) {
      root.dataset.uiSkin = resolved;
    } else if (typeof root.setAttribute === 'function') {
      root.setAttribute('data-ui-skin', resolved);
    }
    applyCustomTokenOverrides(targetDoc, def.tokens);
    appliedSkin.set(root, def);
  }
  return resolved;
}

/** Syncs `document.documentElement.dataset.reducedMotion` for semantic motion-token collapse. */
export function applyReducedMotionAttr(reduced: boolean, doc?: Document): void {
  const targetDoc = getTargetDocument(doc);
  const root = targetDoc?.documentElement;
  if (!root) return;
  const value = reduced ? 'true' : 'false';
  if (root.dataset) {
    if (root.dataset.reducedMotion !== value) root.dataset.reducedMotion = value;
  } else if (typeof root.setAttribute === 'function') {
    root.setAttribute('data-reduced-motion', value);
  }
}

// Alias matching design.md naming
export const listSkins = listUiSkins;
