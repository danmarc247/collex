/** The contract being played, under the name of the place. Hidden in ordinary replays and outposts. */
import { replayBoard as text } from '../contracts/strings/replayBoard';
import { h, setHidden, setText } from './dom';
import type { Part } from './part';
import type { HudState } from './state';
import './contractChip.css';

export function createContractChip(): Part {
  const name = h('span', { class: 'contract-name', 'data-testid': 'contract-name' });
  const reward = h('span', { class: 'contract-reward', 'data-testid': 'contract-reward' });
  const el = h(
    'div',
    { class: 'contract-chip', hidden: true, role: 'status', 'data-testid': 'contract-chip' },
    name,
    reward,
  );
  let shown: HudState['contract'] | undefined;
  return {
    el,
    update({ contract = null }) {
      if (contract === shown) return;
      shown = contract;
      setHidden(el, !contract);
      setText(name, contract ? `${text.active} // ${text.contract(contract)}` : '');
      setText(reward, contract ? text.reward(contract) : '');
    },
  };
}
