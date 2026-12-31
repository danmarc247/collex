import type { ItemSlot, Tier } from '../../sim/items';

export type TerminalLifecycleState = 'idle' | 'proximity' | 'active';

export type TerminalMenuId = 'root' | 'operational_record' | 'equipment_register' | 'sector_directives';

export type EntropyPresentationBand = 'low' | 'moderate' | 'high' | 'extreme';

export type TerminalNavAction =
  | { readonly type: 'up' }
  | { readonly type: 'down' }
  | { readonly type: 'confirm' }
  | { readonly type: 'back' }
  | { readonly type: 'disconnect' }
  | { readonly type: 'select_index'; readonly index: number }
  | { readonly type: 'hover_index'; readonly index: number | null };

export interface TerminalEquippedEntry {
  readonly slot: ItemSlot;
  readonly slotLabel: string;
  readonly name: string;
  readonly tier: Tier;
  readonly tierLabel: string;
  readonly tierHex: string;
  readonly itemLevel: number;
  readonly summary: string;
}

/**
 * Immutable read-only projection of authoritative ECS state for the Outpost-04 Compliance Terminal.
 * Never holds references to mutable ECS traits or Three.js objects.
 */
export interface TerminalReadModel {
  readonly operativeId: string;
  readonly outpostLabel: string;
  readonly clearanceLevel: number;
  readonly xp: number;
  readonly xpNext: number;
  readonly integrity: number;
  readonly integrityMax: number;
  readonly compliance: number;
  readonly entropy: number;
  readonly kills: number;
  readonly deaths: number;
  readonly sectorsCleared: number;
  readonly fellFor: number;
  readonly currentScene: string;
  readonly currentSectorNumber: number;
  readonly currentSectorLabel: string;
  readonly objectiveSummary: string;
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
  readonly stims: number;
  /** Whole seconds remaining on the reusable injector. */
  readonly stimCooldown?: number;
  readonly bagCount: number;
  readonly equipped: readonly TerminalEquippedEntry[];
}

export interface TerminalMenuItem {
  readonly id: string;
  readonly label: string;
  readonly action: 'open_record' | 'open_equipment' | 'open_directives' | 'disconnect' | 'back';
}

export interface TerminalPresentation {
  readonly revision: number;
  readonly state: TerminalLifecycleState;
  readonly menu: TerminalMenuId;
  readonly selectedIndex: number;
  readonly hoveredIndex: number | null;
  readonly menuItems: readonly TerminalMenuItem[];
  readonly readModel: TerminalReadModel;
  readonly narrativeExperimentEnabled: boolean;
  readonly entropyBand: EntropyPresentationBand;
  readonly narrativeFragment: string | null;
  readonly reducedMotion: boolean;
  readonly interactPrompt: string;
}

/** Normalized UV rectangle `[uMin, uMax] x [vMin, vMax]` on the terminal screen plane. */
export interface TerminalHitTarget {
  readonly index: number;
  readonly id: string;
  readonly uMin: number;
  readonly uMax: number;
  readonly vMin: number;
  readonly vMax: number;
}

export interface TerminalTheme {
  readonly bg: string;
  readonly surface: string;
  readonly border: string;
  readonly textPrimary: string;
  readonly textMuted: string;
  readonly accentCyan: string;
  readonly accentAmber: string;
  readonly accentRed: string;
  readonly fontMono: string;
}

export const DEFAULT_TERMINAL_THEME: TerminalTheme = Object.freeze({
  bg: '#07090c',
  surface: '#101419',
  border: '#2a343d',
  textPrimary: '#e4e7ea',
  textMuted: '#88949e',
  accentCyan: '#18e0d0',
  accentAmber: '#ffb347',
  accentRed: '#d1123f',
  fontMono: '"IBM Plex Mono", "JetBrains Mono", "Fira Code", monospace',
});

/**
 * Reusable rendering-library abstraction for world-space UI backends.
 * Allows swapping the rendering implementation without modifying gameplay or presentation code.
 */
export interface WorldSpaceUIAdapter {
  mount(): void;
  update(presentation: TerminalPresentation, timeSec: number): void;
  setVisible(visible: boolean): void;
  setFocused(focused: boolean): void;
  resize(width: number, height: number): void;
  getHitTargets(): readonly TerminalHitTarget[];
  dispose(): void;
}
