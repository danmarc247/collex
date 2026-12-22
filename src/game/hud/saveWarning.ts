import './saveWarning.css';
import { h, setHidden } from './dom';
import { STR } from './strings';

export function createSaveWarning(parent: HTMLElement) {
  const alert = h('div', {
    role: 'alert',
    class: 'save-warning',
    'data-testid': 'save-warning',
    hidden: true,
    text: STR.saveWarning,
  });
  parent.append(alert);
  return (visible = false) => setHidden(alert, !visible);
}
