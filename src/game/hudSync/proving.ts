/** The readout of the proving bay in the outposts, shown only while the player stands in the bay. */

import {
  getProvingTelemetry,
  isInsideProvingBay,
  type ProvingMode,
  type ProvingTelemetry,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';

type Readout = ProvingTelemetry & { readonly mode: ProvingMode };

export function createProvingFeed() {
  let shown: Readout | null = null;
  let previous: ProvingTelemetry | null = null;

  function reset(): void {
    shown = null;
    previous = null;
  }

  return {
    read(
      { provingBay: bay }: Pick<Sim, 'provingBay'>,
      player: { x: number; z: number },
      inOutpost: boolean,
    ): Readout | null {
      // A trial has a card of its own.
      if (
        !inOutpost ||
        !bay ||
        bay.trial ||
        (!bay.safety.inBay && !isInsideProvingBay(bay, player.x, player.z))
      ) {
        reset();
        return null;
      }

      const telemetry = getProvingTelemetry(bay);
      if (previous !== telemetry || shown?.mode !== bay.mode) {
        shown = Object.freeze({ ...telemetry, mode: bay.mode });
        previous = telemetry;
      }
      return shown;
    },
    reset,
  };
}
