/** The words of floating texts. The simulation names pickups and reasons by id. */
import { CURRENCY_NAMES, ONE_CIPHER_KEY } from '../../sim/items';
import type { SimEvent } from '../../sim/world/events';
import { STAT_LABELS } from '../contracts/strings';

type Pickup = Extract<SimEvent, { type: 'pickup' }>;

const REASONS: Readonly<Record<string, string>> = {
  streak: 'kill streak',
  decay: 'no kills',
  stillness: 'standing still',
  unscripted_exit: 'left without a kill',
};

export function pickupText(what: Pickup['what'], amount: number): string {
  const names: Readonly<Record<string, string>> = {
    scrip: CURRENCY_NAMES.scrip,
    tape: CURRENCY_NAMES.tape,
    redaction: amount === 1 ? ONE_CIPHER_KEY : CURRENCY_NAMES.redactions,
    stim: 'Stim',
  };
  return `+${amount} ${names[what] ?? what}`;
}

export function meterText(meter: 'Rating' | 'Entropy', delta: number, reason: string): string {
  return `${delta > 0 ? '+' : ''}${Math.round(delta)} ${meter}: ${REASONS[reason] ?? reason}`;
}

export function energyText(amount: number): string {
  return `+${Math.round(amount)} ${STAT_LABELS.caffeine}`;
}
