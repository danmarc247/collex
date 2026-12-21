import type {
  EntropyPresentationBand,
  TerminalLifecycleState,
  TerminalMenuId,
  TerminalMenuItem,
  TerminalNavAction,
  TerminalPresentation,
  TerminalReadModel,
} from './types';

const ROOT_MENU_ITEMS: readonly TerminalMenuItem[] = Object.freeze([
  Object.freeze({ id: 'operational_record', label: 'OPERATIONAL RECORD', action: 'open_record' }),
  Object.freeze({ id: 'equipment_register', label: 'EQUIPMENT REGISTER', action: 'open_equipment' }),
  Object.freeze({ id: 'sector_directives', label: 'SECTOR DIRECTIVES', action: 'open_directives' }),
  Object.freeze({ id: 'disconnect', label: 'DISCONNECT', action: 'disconnect' }),
]);

const SUBMENU_BACK_ITEMS: readonly TerminalMenuItem[] = Object.freeze([
  Object.freeze({ id: 'back', label: 'RETURN TO ROOT', action: 'back' }),
  Object.freeze({ id: 'disconnect', label: 'DISCONNECT', action: 'disconnect' }),
]);

/**
 * Experimental diegetic fragments keyed by Entropy band.
 * Preserves mystery and never alters authoritative gameplay numbers.
 */
const ENTROPY_FRAGMENTS: Readonly<Record<EntropyPresentationBand, string | null>> = Object.freeze({
  low: 'OPERATIVE RESPONSE WITHIN EXPECTED PARAMETERS',
  moderate: 'PREDICTED MOVEMENT SEQUENCE EXCEEDED',
  high: 'OBSERVATION RECORD CORRUPTED // RE-INDEXING',
  extreme: 'THIS INTERFACE WAS NOT INTENDED FOR YOU',
});

export function classifyEntropyBand(entropy: number): EntropyPresentationBand {
  const safe = Number.isFinite(entropy) ? Math.max(0, Math.min(100, entropy)) : 0;
  if (safe >= 85) return 'extreme';
  if (safe >= 55) return 'high';
  if (safe >= 25) return 'moderate';
  return 'low';
}

function signatureOf(
  state: TerminalLifecycleState,
  menu: TerminalMenuId,
  selectedIndex: number,
  hoveredIndex: number | null,
  narrativeExperimentEnabled: boolean,
  reducedMotion: boolean,
  model: TerminalReadModel,
): string {
  const eqSig = model.equipped.map((e) => `${e.slot}:${e.name}:${e.tier}:${e.itemLevel}`).join('|');
  return [
    state,
    menu,
    selectedIndex,
    hoveredIndex ?? -1,
    narrativeExperimentEnabled ? 1 : 0,
    reducedMotion ? 1 : 0,
    model.clearanceLevel,
    model.xp,
    model.xpNext,
    model.integrity,
    model.integrityMax,
    model.compliance,
    model.entropy,
    model.kills,
    model.deaths,
    model.sectorsCleared,
    model.bestDepth,
    model.currentSectorNumber,
    model.scrip,
    model.tape,
    model.redactions,
    model.stims,
    model.bagCount,
    eqSig,
  ].join(';');
}

export interface TerminalPresentationOptions {
  readonly narrativeExperimentEnabled?: boolean;
  readonly reducedMotion?: boolean;
  readonly interactPrompt?: string;
}

export class TerminalPresentationController {
  private state: TerminalLifecycleState = 'idle';
  private menu: TerminalMenuId = 'root';
  private selectedIndex = 0;
  private hoveredIndex: number | null = null;
  private narrativeExperimentEnabled: boolean;
  private reducedMotion: boolean;
  private interactPrompt: string;
  private readModel: TerminalReadModel;
  private revision = 1;
  private lastSig = '';
  private cached: TerminalPresentation;

  constructor(initialModel: TerminalReadModel, options?: TerminalPresentationOptions) {
    this.readModel = initialModel;
    this.narrativeExperimentEnabled = options?.narrativeExperimentEnabled ?? false;
    this.reducedMotion = options?.reducedMotion ?? false;
    this.interactPrompt = options?.interactPrompt ?? '[E / F] ACCESS COMPLIANCE TERMINAL';
    this.lastSig = signatureOf(
      this.state,
      this.menu,
      this.selectedIndex,
      this.hoveredIndex,
      this.narrativeExperimentEnabled,
      this.reducedMotion,
      this.readModel,
    );
    this.cached = this.buildSnapshot();
  }

  getSnapshot(): TerminalPresentation {
    return this.cached;
  }

  getState(): TerminalLifecycleState {
    return this.state;
  }

  setNarrativeExperimentEnabled(enabled: boolean): void {
    if (this.narrativeExperimentEnabled === enabled) return;
    this.narrativeExperimentEnabled = enabled;
    this.recompute();
  }

  setReducedMotion(reduced: boolean): void {
    if (this.reducedMotion === reduced) return;
    this.reducedMotion = reduced;
    this.recompute();
  }

  setReadModel(next: TerminalReadModel): void {
    this.readModel = next;
    this.recompute();
  }

  setProximity(inRange: boolean): void {
    if (this.state === 'active') return;
    const nextState: TerminalLifecycleState = inRange ? 'proximity' : 'idle';
    if (nextState === this.state) return;
    this.state = nextState;
    this.recompute();
  }

  activate(): void {
    if (this.state === 'active') return;
    this.state = 'active';
    this.menu = 'root';
    this.selectedIndex = 0;
    this.hoveredIndex = null;
    this.recompute();
  }

  disconnect(inRange: boolean): void {
    const nextState: TerminalLifecycleState = inRange ? 'proximity' : 'idle';
    if (this.state === nextState && this.menu === 'root' && this.hoveredIndex === null) return;
    this.state = nextState;
    this.menu = 'root';
    this.selectedIndex = 0;
    this.hoveredIndex = null;
    this.recompute();
  }

  /**
   * Applies a navigation action when active.
   * Returns `'disconnected'` if the user confirmed Disconnect or backed out from root.
   */
  applyAction(action: TerminalNavAction, inRange: boolean): 'handled' | 'disconnected' | 'ignored' {
    if (this.state !== 'active') return 'ignored';
    const items = this.currentMenuItems();

    switch (action.type) {
      case 'up': {
        this.selectedIndex = (this.selectedIndex - 1 + items.length) % items.length;
        this.recompute();
        return 'handled';
      }
      case 'down': {
        this.selectedIndex = (this.selectedIndex + 1) % items.length;
        this.recompute();
        return 'handled';
      }
      case 'hover_index': {
        const nextHover =
          action.index !== null && action.index >= 0 && action.index < items.length ? action.index : null;
        if (nextHover !== this.hoveredIndex) {
          this.hoveredIndex = nextHover;
          if (nextHover !== null) this.selectedIndex = nextHover;
          this.recompute();
        }
        return 'handled';
      }
      case 'select_index': {
        if (action.index < 0 || action.index >= items.length) return 'ignored';
        this.selectedIndex = action.index;
        return this.confirmCurrent(inRange);
      }
      case 'confirm':
        return this.confirmCurrent(inRange);
      case 'back': {
        if (this.menu !== 'root') {
          this.menu = 'root';
          this.selectedIndex = 0;
          this.hoveredIndex = null;
          this.recompute();
          return 'handled';
        }
        this.disconnect(inRange);
        return 'disconnected';
      }
      case 'disconnect': {
        this.disconnect(inRange);
        return 'disconnected';
      }
    }
  }

  private confirmCurrent(inRange: boolean): 'handled' | 'disconnected' {
    const items = this.currentMenuItems();
    const chosen = items[this.selectedIndex];
    if (!chosen) return 'handled';

    switch (chosen.action) {
      case 'open_record':
        this.menu = 'operational_record';
        this.selectedIndex = 0;
        this.hoveredIndex = null;
        this.recompute();
        return 'handled';
      case 'open_equipment':
        this.menu = 'equipment_register';
        this.selectedIndex = 0;
        this.hoveredIndex = null;
        this.recompute();
        return 'handled';
      case 'open_directives':
        this.menu = 'sector_directives';
        this.selectedIndex = 0;
        this.hoveredIndex = null;
        this.recompute();
        return 'handled';
      case 'back':
        this.menu = 'root';
        this.selectedIndex = 0;
        this.hoveredIndex = null;
        this.recompute();
        return 'handled';
      case 'disconnect':
        this.disconnect(inRange);
        return 'disconnected';
    }
  }

  private currentMenuItems(): readonly TerminalMenuItem[] {
    return this.menu === 'root' ? ROOT_MENU_ITEMS : SUBMENU_BACK_ITEMS;
  }

  private recompute(): void {
    const sig = signatureOf(
      this.state,
      this.menu,
      this.selectedIndex,
      this.hoveredIndex,
      this.narrativeExperimentEnabled,
      this.reducedMotion,
      this.readModel,
    );
    if (sig === this.lastSig) return;
    this.lastSig = sig;
    this.revision += 1;
    this.cached = this.buildSnapshot();
  }

  private buildSnapshot(): TerminalPresentation {
    const entropyBand = classifyEntropyBand(this.readModel.entropy);
    const narrativeFragment = this.narrativeExperimentEnabled ? ENTROPY_FRAGMENTS[entropyBand] : null;
    return Object.freeze({
      revision: this.revision,
      state: this.state,
      menu: this.menu,
      selectedIndex: this.selectedIndex,
      hoveredIndex: this.hoveredIndex,
      menuItems: this.currentMenuItems(),
      readModel: this.readModel,
      narrativeExperimentEnabled: this.narrativeExperimentEnabled,
      entropyBand,
      narrativeFragment,
      reducedMotion: this.reducedMotion,
      interactPrompt: this.interactPrompt,
    });
  }
}
