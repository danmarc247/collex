/**
 * Prepare page-paint programs during loading for the radar reveal and the first kill.
 *
 * The clearance bar sits between two pixels, because its zone is centred by a transform. When the
 * end of its fill first cuts through a separator, Chromium's rasterizer compiles a program for that
 * and holds the whole page for 70 to 110 ms. One mark cut the same way asks for the same program.
 * The colour is not part of the program, so the mark is as good as transparent (fully transparent
 * paint is skipped).
 */
export function warmHudPaint(parent: HTMLElement, signal: AbortSignal): () => void {
  const el = document.createElement('div');
  el.dataset.paintWarmup = '';
  el.setAttribute('aria-hidden', 'true');
  // The offset stays between two pixels at the common display scales. On top, so that nothing hides it.
  el.style.cssText =
    'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translateX(0.37px)';
  const clip = document.createElement('div');
  clip.style.cssText = 'position:relative;width:8.7px;height:4px;overflow:hidden';
  const mark = document.createElement('i');
  mark.style.cssText = 'position:absolute;left:8px;top:0;width:2px;height:4px;background:rgb(0 0 0 / 0.004)';
  clip.append(mark);
  el.append(clip);
  // Chromium uses a separate GPU program to composite the round minimap canvas.
  // A small painted disc warms it before the HUD fades into the opening flyby.
  const radar = document.createElement('canvas');
  radar.width = radar.height = 16;
  radar.style.cssText = 'position:absolute;left:0;top:0;opacity:0.005;border-radius:50%';
  radar.getContext('2d')?.fillRect(0, 0, radar.width, radar.height);
  el.append(radar);
  // Warm Skia's brightness filter and dashed/double loot-label border paint programs before the first kill.
  const streakProbe = document.createElement('span');
  streakProbe.style.cssText =
    'position:absolute;left:0;top:0;width:6px;height:6px;opacity:0.004;border:1px dashed #fff;filter:brightness(1.01)';
  const rareLootProbe = document.createElement('span');
  rareLootProbe.style.cssText =
    'position:absolute;left:8px;top:0;width:8px;height:6px;opacity:0.004;border:3px double #fff';
  el.append(streakProbe, rareLootProbe);
  parent.append(el);
  const remove = () => {
    signal.removeEventListener('abort', remove);
    el.remove();
  };
  signal.addEventListener('abort', remove);
  return remove;
}
