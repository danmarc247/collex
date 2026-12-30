/**
 * The first time the browser draws certain things it compiles its own drawing programs, and each holds the picture
 * for 35 to 55 ms: a group of layers at partial opacity and a round canvas such as the minimap (the HUD fades in after
 * an arrival), a tilted layer of one colour (the first thing that breaks). Specks nobody can
 * see ask for them behind the loading screen.
 */
const HOLD_MS = 400;
/** One canvas pixel per screen pixel, like the minimap: a scaled canvas uses another program. */
const SIZE = 24;
const SPECK =
  'position:fixed;top:40px;width:24px;height:24px;opacity:0.01;pointer-events:none;z-index:2147483647;';

let drawn = false;

function layer(inset: string): HTMLElement {
  const el = document.createElement('i');
  el.style.cssText = `position:absolute;inset:${inset};background:#000;will-change:transform`;
  return el;
}

/** Once per page. Resolves when the browser had time to draw them. */
export async function drawFirstFade(root: HTMLElement = document.body): Promise<void> {
  if (drawn) return;
  drawn = true;
  const group = document.createElement('div');
  group.style.cssText = `${SPECK}left:40.3px;transform:rotate(0.5deg)`;
  group.append(layer('0 8px 0 0'), layer('0 0 0 8px'));
  const round = document.createElement('div');
  round.style.cssText = `${SPECK}left:80px`;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas.style.cssText = 'display:block;border-radius:50%';
  round.append(canvas);
  const plain = document.createElement('div');
  plain.style.cssText = `${SPECK}left:120.3px;transform:rotate(0.5deg);background:#000;will-change:transform`;
  const specks = [group, round, plain];
  for (const el of specks) {
    el.setAttribute('aria-hidden', 'true');
    root.append(el);
  }
  // The program is only asked for when the canvas changes while it is on the screen.
  const brush = canvas.getContext('2d');
  const end = performance.now() + HOLD_MS;
  for (let i = 0; performance.now() < end; i++) {
    brush?.fillRect(i % SIZE, 0, 1, SIZE);
    await new Promise((resolve) => setTimeout(resolve, 16));
  }
  for (const el of specks) el.remove();
}
