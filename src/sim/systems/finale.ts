/**
 * The phase machine of the finale in `wet_room_finale` (OpenSpec change act4-finale).
 *
 * Pure: no three, DOM, ink, clock or randomness. The caller passes plain values each fixed step and
 * plays the returned cues. A cue names a moment, not a text; `src/game/story/finaleCues.ts` maps it to ink.
 */
import { FINALE_CUES, type FinaleCue, SILENCE_BEATS, type SilenceBeat } from '../../shared/worldVocab';
import { ACT5_FINALE_PHASE_THRESHOLDS } from '../enemies';
import { FINALE, FINALE_GATE_ZONES } from './finaleTuning';

const STEPS_PER_SECOND = 60;

export type FinaleGateCondition = (typeof FINALE_GATE_ZONES)[number] | 'level' | 'chapter15' | 'knowledge';

export interface FinaleGateInput {
  /** An ending was reached, so the campaign is over. */
  readonly freeRoam: boolean;
  readonly level: number;
  /** Ids of the cleared zones of Sector 5. */
  readonly zonesCleared: readonly string[];
  readonly chapter15Told: boolean;
  /** The story's `know()`, 0 to 100. */
  readonly knowledge: number;
}

/** What the gate from Outpost V to `wet_room_finale` still asks for, in display order. Empty means open. */
export function finaleGateMissing(v: FinaleGateInput): FinaleGateCondition[] {
  if (v.freeRoam) return [];
  const missing: FinaleGateCondition[] = FINALE_GATE_ZONES.filter((id) => !v.zonesCleared.includes(id));
  if (v.level < FINALE.gateLevel) missing.push('level');
  if (!v.chapter15Told) missing.push('chapter15');
  if (v.knowledge < FINALE.gateKnowledge) missing.push('knowledge');
  return missing;
}

export type FinalePhase = 'approach' | 'address' | 'pivot' | 'ensemble' | 'sovereign' | 'silence' | 'ending';
export type FinaleStart = 'approach' | 'ensemble' | 'sovereign';
export type RefusalEnding = 'quiet' | 'courtesy' | 'audit';

export type { FinaleCue, SilenceBeat };
export { FINALE_CUES, SILENCE_BEATS };

export interface FinaleInput {
  readonly distanceToChair: number;
  /** An attack or skill was used in this step. */
  readonly attack: boolean;
  /** Chapter 16 has reached its choice. */
  readonly addressDone: boolean;
  readonly choice: 'raise' | 'refuse' | null;
  readonly lastWords: RefusalEnding | null;
  /** The story allows refusal (friction 15 or more). */
  readonly refusalAllowed: boolean;
  readonly operativesDown: number;
  /** Health of the Pale Sovereign and of the player, 0 to 1. */
  readonly bossHealth: number;
  readonly playerHealth: number;
  /** The Pale Sovereign sends out a shockwave in this step. */
  readonly bossShockwave: boolean;
}

export interface FinaleState {
  phase: FinalePhase;
  /** Steps since the phase started. */
  step: number;
  readonly freeRoam: boolean;
  refusal: boolean;
  /** Consecutive steps without an attack while refusal is allowed. */
  still: number;
  /** Steps since the core opened, or null while it is closed. */
  core: number | null;
  /** The phase an attack returns to during Silence. */
  silenceFrom: 'pivot' | 'ensemble' | 'sovereign' | null;
  /** One-shot Silence beat emitted on the current step, or null. */
  beat: SilenceBeat | null;
  /** The line that opens the Sovereign phase, until it has been played. */
  entrance: 'sovereign_after_death' | 'sovereign_again' | null;
  saidRings: boolean;
  saidFold: boolean;
  saidHurt: boolean;
  ending: '' | 'renewal' | RefusalEnding;
  /** The Pale Sovereign was beaten. Never true after a refusal. */
  defeated: boolean;
}

/** Where a visit begins. Chapter 16 is told once, so a new attempt resumes at the fight. */
export function finaleStart(v: {
  readonly freeRoam: boolean;
  readonly chapterTold: boolean;
  readonly sovereignRisen: boolean;
}): FinaleStart {
  if (v.freeRoam || v.sovereignRisen) return 'sovereign';
  return v.chapterTold ? 'ensemble' : 'approach';
}

export function createFinale(options: {
  readonly start: FinaleStart;
  readonly freeRoam: boolean;
}): FinaleState {
  const { start, freeRoam } = options;
  return {
    phase: freeRoam ? 'sovereign' : start,
    step: 0,
    freeRoam,
    refusal: false,
    still: 0,
    core: null,
    silenceFrom: null,
    beat: null,
    entrance: freeRoam ? 'sovereign_again' : start === 'sovereign' ? 'sovereign_after_death' : null,
    saidRings: false,
    saidFold: false,
    saidHurt: false,
    ending: '',
    defeated: false,
  };
}

function enter(s: FinaleState, phase: FinalePhase): void {
  s.phase = phase;
  s.step = 0;
}

function finish(s: FinaleState, cues: FinaleCue[]): void {
  s.defeated = true;
  if (!s.freeRoam) {
    s.ending = 'renewal';
    cues.push('sovereign_down');
  }
  enter(s, 'ending');
}

function startSilence(s: FinaleState, from: 'pivot' | 'ensemble' | 'sovereign'): void {
  s.silenceFrom = from;
  enter(s, 'silence');
  s.beat = 'chimes_stutter';
}

function silenceBeatAt(step: number): SilenceBeat | null {
  if (step === FINALE.silenceBeats.radioPing) return 'radio_ping';
  if (step === FINALE.silenceBeats.emitterOff) return 'emitter_off';
  if (step === FINALE.silenceBeats.waterStill) return 'water_still';
  return null;
}

/** Counts stillness. Returns true when Silence starts in this step. */
function stoodStill(s: FinaleState, attack: boolean): boolean {
  s.still = attack || !s.refusal ? 0 : s.still + 1;
  return s.still >= FINALE.silenceAfterSteps;
}

function stepSovereign(s: FinaleState, input: FinaleInput, cues: FinaleCue[]): void {
  if (s.entrance) {
    cues.push(s.entrance);
    s.entrance = null;
  }
  if (s.core !== null) {
    s.core++;
    if (input.attack && s.core > FINALE.coreIgnoreAttackSteps) finish(s, cues);
    else if (s.core >= FINALE.coreSteps) {
      if (s.refusal) startSilence(s, 'sovereign');
      else finish(s, cues);
    }
    return;
  }
  if (input.bossHealth <= 0) {
    s.core = 0;
    cues.push('sovereign_core');
    return;
  }
  if (!s.saidFold && input.bossHealth <= ACT5_FINALE_PHASE_THRESHOLDS.phase2FoldRatio) {
    s.saidFold = true;
    cues.push('sovereign_folds_room');
  } else if (
    !s.saidRings &&
    !s.saidFold &&
    input.bossShockwave &&
    input.bossHealth <= ACT5_FINALE_PHASE_THRESHOLDS.phase1BreachRatio
  ) {
    s.saidRings = true;
    cues.push('sovereign_floor_rings');
  }
  if (!s.saidHurt && input.playerHealth < FINALE.playerHurtBelow) {
    s.saidHurt = true;
    cues.push('sovereign_player_hurt');
  }
  if (stoodStill(s, input.attack)) startSilence(s, 'sovereign');
  else if (FINALE.stillLineSteps.includes(s.still)) cues.push('sovereign_player_still');
}

function stepSilence(s: FinaleState, input: FinaleInput, cues: FinaleCue[]): void {
  if (s.silenceFrom === 'pivot' || s.step > FINALE.lastWordsStep) {
    if (input.lastWords) {
      s.ending = input.lastWords;
      enter(s, 'ending');
      return;
    }
    s.beat = silenceBeatAt(s.step);
    return;
  }
  if (input.attack) {
    if (s.core !== null) finish(s, cues);
    else {
      s.still = 0;
      enter(s, s.silenceFrom ?? 'ensemble');
    }
    return;
  }
  s.beat = silenceBeatAt(s.step);
  if (s.step === FINALE.lastWordsStep) {
    cues.push(s.silenceFrom === 'sovereign' ? 'last_words_sovereign' : 'last_words');
  }
}

/** Advances the finale by one fixed step, in place, and returns the moments to play. */
export function stepFinale(s: FinaleState, input: FinaleInput): FinaleCue[] {
  const cues: FinaleCue[] = [];
  s.beat = null;
  s.step++;
  s.refusal = input.refusalAllowed && !s.freeRoam;
  switch (s.phase) {
    case 'approach':
      if (input.distanceToChair <= FINALE.addressDistance || s.step >= FINALE.addressLatestStep) {
        enter(s, 'address');
        cues.push('address');
      }
      break;
    case 'address':
      if (input.addressDone) enter(s, 'pivot');
      break;
    case 'pivot':
      if (input.choice === 'raise') enter(s, 'ensemble');
      else if (input.choice === 'refuse' && s.refusal) startSilence(s, 'pivot');
      break;
    case 'ensemble':
      if (stoodStill(s, input.attack)) startSilence(s, 'ensemble');
      else if (input.operativesDown >= FINALE.operatives) {
        enter(s, 'sovereign');
        cues.push('sovereign_rises');
      }
      break;
    case 'sovereign':
      stepSovereign(s, input, cues);
      break;
    case 'silence':
      stepSilence(s, input, cues);
      break;
    case 'ending':
      break;
  }
  return cues;
}

export interface FinaleSilenceState {
  readonly active: boolean;
  readonly emitterOn: boolean;
  readonly emitterOff: boolean;
  readonly waterStill: boolean;
  readonly step: number;
}

/** Current Silence beat progression for audio and visuals. Persists emitterOff/waterStill into refusal endings. */
export function finaleSilenceStage(s: FinaleState): FinaleSilenceState {
  if (s.phase === 'silence') {
    const emitterOff = s.step >= FINALE.silenceBeats.emitterOff;
    return {
      active: true,
      emitterOn: !emitterOff,
      emitterOff,
      waterStill: s.step >= FINALE.silenceBeats.waterStill,
      step: s.step,
    };
  }
  if (s.phase === 'ending' && !s.defeated) {
    return {
      active: false,
      emitterOn: false,
      emitterOff: true,
      waterStill: true,
      step: FINALE.silenceBeats.waterStill,
    };
  }
  return { active: false, emitterOn: false, emitterOff: false, waterStill: false, step: 0 };
}

/** Whether the last words can be chosen: nothing cancels the refusal any more. */
export function finaleLastWordsOpen(s: FinaleState): boolean {
  return s.phase === 'silence' && (s.silenceFrom === 'pivot' || s.step >= FINALE.lastWordsStep);
}

/** False while the player's attack does nothing. */
export function finaleAllowsAttack(s: FinaleState): boolean {
  if (s.phase === 'approach' || s.phase === 'address' || s.phase === 'pivot' || s.phase === 'ending')
    return false;
  return !finaleLastWordsOpen(s);
}

export interface FinaleNotice {
  /** Whole seconds until Silence starts, or null when nothing counts down. */
  readonly secondsLeft: number | null;
  /** What an attack does now: keep fighting, finish the Pale Sovereign, or nothing. */
  readonly attack: 'continue' | 'finish' | null;
}

const seconds = (steps: number): number => Math.max(1, Math.ceil(steps / STEPS_PER_SECOND));

/** The notice that refusing skips the Pale Sovereign and its rewards, or null when it is not shown. */
export function finaleNotice(s: FinaleState): FinaleNotice | null {
  if (!s.refusal) return null;
  if (s.phase === 'pivot') return { secondsLeft: null, attack: null };
  if (s.phase === 'silence') {
    if (finaleLastWordsOpen(s)) return { secondsLeft: null, attack: null };
    return { secondsLeft: null, attack: s.core !== null ? 'finish' : 'continue' };
  }
  if (s.phase !== 'ensemble' && s.phase !== 'sovereign') return null;
  if (s.core !== null) return { secondsLeft: seconds(FINALE.coreSteps - s.core), attack: 'finish' };
  if (s.still < FINALE.noticeAfterSteps) return null;
  return { secondsLeft: seconds(FINALE.silenceAfterSteps - s.still), attack: 'continue' };
}
