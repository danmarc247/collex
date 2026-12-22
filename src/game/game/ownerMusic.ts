import type { AudioEngine, AudioMix } from '../../engine/audio/api';
import type { Sim } from '../../sim/sim';
import { resolveTileset } from '../view/level/tilesets';
import type { createScoreSession } from './scoreSession';

declare const __OWNER_MUSIC__: { files: string[]; slots: Parameters<typeof createScoreSession>[1] };

export function ownerMusic(audio: AudioEngine | null, sim: Sim) {
  const output = audio?.musicInput;
  if (!output || typeof __OWNER_MUSIC__ === 'undefined' || !__OWNER_MUSIC__.files.length) return;
  let session: ReturnType<typeof createScoreSession> | undefined;
  let loading = false;
  let disposed = false;
  let level: Sim['level'] | undefined;
  let tileset = '';
  return {
    update(mix: AudioMix, dt: number, volume: number, title: boolean, dialogue: boolean, collapse: boolean) {
      if (disposed || !audio?.unlocked || document.hidden) return;
      if (!session) {
        if (loading || !volume || collapse) return;
        loading = true;
        void import('./scoreSession')
          .then(({ createScoreSession }) => {
            if (!disposed) session = createScoreSession(output, __OWNER_MUSIC__.slots, __OWNER_MUSIC__.files);
          })
          .catch(() => {
            disposed = true;
          });
        return;
      }
      if (level !== sim.level) {
        level = sim.level;
        tileset = resolveTileset(level).id;
      }
      void session.update(
        {
          scene: title ? 'title' : sim.level.theme,
          tileset,
          combat: mix.combat,
          unlocked: true,
          collapse,
          menu: mix.menu,
          dialogue,
          volume,
          bossDistance: mix.bossDistance ?? Infinity,
        },
        dt,
      );
    },
    status: () => session?.status() ?? 'silent',
    dispose() {
      disposed = true;
      session?.dispose();
    },
  };
}
