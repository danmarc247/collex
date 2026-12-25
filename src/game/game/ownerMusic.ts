import type { AudioEngine, AudioMix } from '../../engine/audio/api';
import type { createOwnerLoop } from '../../engine/audio/ownerLoop';
import { resolveTileset } from '../../shared/tilesets';
import { finaleRuntime } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { CollapsePhase } from '../collapse';
import type { Settings } from '../contracts/hudState';
import { musicSlot } from '../musicSlots';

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
  const canObserve =
    typeof MutationObserver === 'function' && typeof Node !== 'undefined' && hud instanceof Node;
  let creditsOpen = false;
  let observingTitle = false;
  const syncCredits = () => {
    creditsOpen = Boolean(hud.querySelector('[data-testid=credits-panel]'));
  };
  const observer = canObserve ? new MutationObserver(syncCredits) : undefined;
  return {
    update(mix: AudioMix, settings: Volumes, title: boolean, dialogue: boolean, collapse: CollapsePhase) {
      if (disposed || document.hidden) return;
      if (observer) {
        if (title && !observingTitle) {
          syncCredits();
          observer.observe(hud, { childList: true, subtree: true });
          observingTitle = true;
        } else if (!title && observingTitle) {
          observer.disconnect();
          observingTitle = false;
          creditsOpen = false;
        }
      }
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
        credits: title
          ? observer
            ? creditsOpen
            : Boolean(hud.querySelector('[data-testid=credits-panel]'))
          : false,
        won: Boolean(finale?.defeated),
        refused: collapse === 'prompt' || (finale?.phase === 'ending' && !finale.defeated),
        silent: collapse === 'running' || collapse === 'hold' || finale?.phase === 'silence',
        finaleFight: finale?.phase === 'ensemble' || finale?.phase === 'sovereign',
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
      observer?.disconnect();
      observingTitle = false;
      player?.dispose();
    },
  };
}
