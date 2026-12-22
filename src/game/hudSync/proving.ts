/** The readout of the proving bay in the outposts, shown only while the player stands in the bay. */
import type { Sim } from '../../sim/sim';
import {
  getProvingTelemetry,
  isInsideProvingBay,
  type ProvingMode,
  type ProvingTelemetry,
} from '../../sim/systems/provingBay';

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
      if (!inOutpost || !bay || (!bay.safety.inBay && !isInsideProvingBay(bay, player.x, player.z))) {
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
