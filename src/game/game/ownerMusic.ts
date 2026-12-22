import type { AudioEngine, AudioMix } from '../../engine/audio/api';
import type { createOwnerLoop } from '../../engine/audio/ownerLoop';
import type { Sim } from '../../sim/sim';
import { finaleRuntime } from '../../sim/systems/finaleRuntime';
import type { CollapsePhase } from '../collapse';
import type { Settings } from '../hud/state';
import { musicSlot } from '../musicSlots';
import { resolveTileset } from '../view/level/tilesets';

/** The `.mp3` names in `public/music/` when the game was built (`vite.config.ts`). */
declare const __OWNER_MUSIC__: readonly string[];

type Volumes = Pick<Settings, 'master' | 'music' | 'muted'>;

/** Plays the owner's loop for the place the player is in; makes no request while there are no files. */
export function ownerMusic(audio: AudioEngine | null, sim: Sim, hud: HTMLElement) {
  const output = audio?.musicInput;
  if (!output || typeof __OWNER_MUSIC__ === 'undefined') return;
  const files = new Set(__OWNER_MUSIC__);
  let player: ReturnType<typeof createOwnerLoop> | undefined;
  let loading = false;
  let disposed = false;
  let level: Sim['level'] | undefined;
  let tileset = resolveTileset(sim.level).id;
  let slot: string | null = null;
  return {
    update(mix: AudioMix, settings: Volumes, title: boolean, dialogue: boolean, collapse: CollapsePhase) {
      if (disposed || document.hidden) return;
      // The master volume is applied after this, on the shared output.
      const volume = settings.muted || !settings.master ? 0 : settings.music;
      const changed = level !== sim.level;
      if (changed) {
        level = sim.level;
        tileset = resolveTileset(level).id;
      }
      const finale = tileset === 'wet_room_finale' ? finaleRuntime(sim)?.finale : undefined;
      const place = {
        tileset,
        title,
        credits: title && Boolean(hud.querySelector('[data-testid=credits-panel]')),
        won: Boolean(finale?.defeated),
        refused: collapse === 'prompt' || (finale?.phase === 'ending' && !finale.defeated),
        silent: collapse === 'running' || collapse === 'hold',
        finaleFight:
          finale?.phase === 'ensemble' ||
          finale?.phase === 'sovereign' ||
          (finale?.phase === 'silence' && finale.silenceFrom !== 'pivot'),
        bossDistance: mix.bossDistance ?? Infinity,
        capstone: Boolean(mix.capstoneBoss),
      };
      slot = musicSlot(place, changed ? null : slot);
      if (player) {
        void player.select(slot, dialogue ? volume * 0.5 : volume);
      } else if (audio.unlocked && !loading && volume && slot && files.has(`${slot}.mp3`)) {
        loading = true;
        void import('../../engine/audio/ownerLoop')
          .then(({ createOwnerLoop }) => {
            if (!disposed) player = createOwnerLoop(output, files);
          })
          .catch(() => {
            disposed = true;
          });
      }
    },
    status: () =>
      player?.status(slot) ??
      (slot ? `${slot}.mp3 · ${files.has(`${slot}.mp3`) ? 'available' : 'missing'}` : 'silent'),
    dispose() {
      disposed = true;
      player?.dispose();
    },
  };
}
