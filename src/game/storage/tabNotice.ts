/** Tells the player that this tab does not save, because the character goes on in another one. */

const TEXT =
  'This character is played in another tab. Nothing is saved here. Close this tab, or reload it to continue from the newer save.';

export function createTabNotice(host: () => HTMLElement = () => document.body): (visible: boolean) => void {
  let el: HTMLElement | undefined;
  return (visible) => {
    if (!visible) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.dataset.testid = 'tab-notice';
      el.setAttribute('role', 'alert');
      el.textContent = TEXT;
      Object.assign(el.style, {
        position: 'fixed',
        zIndex: '1000',
        top: '16%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'max-content',
        maxWidth: 'min(520px, 90vw)',
        padding: '10px 14px',
        background: 'rgba(5, 6, 8, 0.92)',
        border: '1px solid #3A3D45',
        borderLeft: '3px solid #18E0D0',
        color: '#F5F5F7',
        font: '14px/1.45 "IBM Plex Mono", ui-monospace, monospace',
        pointerEvents: 'none',
      });
    }
    host().append(el);
  };
}
