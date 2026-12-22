import { createStemPlayer } from '../../engine/audio/stemPlayer';
import { initialScore, nextMusicState, slotFor } from '../musicDirector';

export interface ScoreFrame {
  scene: string;
  tileset: string;
  combat: number;
  unlocked: boolean;
  collapse: boolean;
  menu: boolean;
  dialogue: boolean;
  volume: number;
  bossDistance: number;
}

export function createScoreSession(
  master: AudioNode,
  slots: Parameters<typeof slotFor>[0],
  files: readonly string[],
  read?: Parameters<typeof createStemPlayer>[1],
) {
  const available = new Set(files);
  const player = createStemPlayer(master.context, read, master);
  let score = initialScore;
  let volume = -1;
  let key = '';
  let name = '';
  const present = (file: string) => available.has(file);
  return {
    update(frame: ScoreFrame, dt: number) {
      if (!frame.unlocked || !available.size || score.collapsed) return;
      if (frame.volume !== volume) {
        volume = frame.volume;
        player.setVolume(1, volume);
      }
      player.setDuck(frame.dialogue, frame.menu);
      const last = score;
      score = nextMusicState(
        score,
        {
          scene: frame.scene,
          combat: frame.combat,
          unlocked: true,
          available: true,
          awakeBossDistance: frame.bossDistance,
          collapse: frame.collapse,
        },
        dt,
      );
      if (score.collapsed) return player.setState(score);
      if (!volume) {
        key = '';
        return;
      }
      const boss = score.state === 'boss';
      const scene = boss ? 'boss' : frame.scene;
      const tileset = boss || scene === 'title' ? '' : frame.tileset;
      const next = `${scene}/${tileset}`;
      if (next === key && last.state === score.state) return;
      key = next;
      const slot = slotFor(slots, scene, tileset);
      name = slot.name;
      return player.playSlot(
        { name, calm: slot.calm.filter(present), combat: slot.combat.filter(present) },
        score,
      );
    },
    status() {
      return `${name} ${score.state} · ${score.gains.join(', ')} · ${(player.decodedBytes() / 1e6).toFixed(2)} MB${player.mismatch(name) ? ' · length mismatch' : ''}`;
    },
    dispose: player.dispose,
  };
}
