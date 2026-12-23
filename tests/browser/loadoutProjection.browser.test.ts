import { expect, test, vi } from 'vitest';
import { createHud, createHudStore, initialHudState } from '../../src/game/hud';
import { createSkillLoadoutPanel } from '../../src/game/hud/skillLoadoutPanel';
import { registerSkillCategoryProvider } from '../../src/game/hud/skillProviderRegistry';

const none = () => {};
function fixture() {
  const eligibilityBySkillId = {
    arc_discharge: { eligible: false, source: 'locked', reason: 'Fixture restriction' },
  } as const;
  const read = vi.fn(() => eligibilityBySkillId);
  const skills = {
    slots: [],
    chassisProfileId: 'arc_technician' as const,
    get eligibilityBySkillId() {
      return read();
    },
  };
  return { skills, read, eligibilityBySkillId };
}

test('closed loadout does not project skill eligibility on health updates', () => {
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const hud = createHud(host, store, {
    flow: none,
    command: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  try {
    const { skills, read } = fixture();
    store.setState({ flow: 'playing', skills });
    read.mockClear();
    for (let i = 0; i < 60; i++) store.setState({ hp: 100 - i });
    expect(read).not.toHaveBeenCalled();
    hud.toggleSkillLoadout(true);
    expect(read).toHaveBeenCalled();
    hud.toggleSkillLoadout(false);
    read.mockClear();
    store.setState({ hp: 40 });
    expect(read).not.toHaveBeenCalled();
  } finally {
    hud.dispose();
    host.remove();
  }
});

test('direct HUD input preserves the live chassis and eligibility for custom categories', () => {
  const host = document.createElement('div');
  document.body.append(host);
  const getSkills = vi.fn(() => []);
  const remove = registerSkillCategoryProvider({
    id: 'projection',
    label: 'Projection',
    order: 30,
    getSkills,
  });
  const panel = createSkillLoadoutPanel({
    root: host,
    onAssignSkill: none,
    onSwapSlots: none,
    onClose: none,
  });
  try {
    const { skills, eligibilityBySkillId } = fixture();
    panel.update({ ...initialHudState(), skills }, true);
    expect(getSkills).toHaveBeenCalledWith(
      expect.objectContaining({ chassisProfileId: 'arc_technician', eligibilityBySkillId }),
    );
  } finally {
    panel.dispose();
    remove();
    host.remove();
  }
});
