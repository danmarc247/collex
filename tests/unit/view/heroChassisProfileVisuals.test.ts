import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { type HeroVisual, syncHeroChassisProfile } from '../../../src/game/view/actors/heroMesh';

function makeStubHeroVisual(): HeroVisual {
  const vg = new THREE.Group();
  const arc = new THREE.Group();
  arc.visible = false;
  const optHead = new THREE.Group();
  optHead.visible = false;
  const optChest = new THREE.Group();
  optChest.visible = false;

  return {
    attachments: [],
    mesh: new THREE.SkinnedMesh(),
    skeleton: {} as HeroVisual['skeleton'],
    triangles: 0,
    profileGroups: {
      vanguard_breacher: [vg],
      arc_technician: [arc],
      optic_marksman: [optHead, optChest],
    },
    activeProfile: 'vanguard_breacher',
    dispose() {},
  };
}

describe('K-04 Chassis Profile subtle 3D avatar trims', () => {
  test('toggles exclusively between Vanguard Breacher, Arc Technician, and Optic Marksman trim groups', () => {
    const visual = makeStubHeroVisual();

    expect(visual.profileGroups.vanguard_breacher[0]?.visible).toBe(true);
    expect(visual.profileGroups.arc_technician[0]?.visible).toBe(false);
    expect(visual.profileGroups.optic_marksman[0]?.visible).toBe(false);
    expect(visual.profileGroups.optic_marksman[1]?.visible).toBe(false);

    syncHeroChassisProfile(visual, 'arc_technician');
    expect(visual.activeProfile).toBe('arc_technician');
    expect(visual.profileGroups.vanguard_breacher[0]?.visible).toBe(false);
    expect(visual.profileGroups.arc_technician[0]?.visible).toBe(true);
    expect(visual.profileGroups.optic_marksman[0]?.visible).toBe(false);

    syncHeroChassisProfile(visual, 'optic_marksman');
    expect(visual.activeProfile).toBe('optic_marksman');
    expect(visual.profileGroups.vanguard_breacher[0]?.visible).toBe(false);
    expect(visual.profileGroups.arc_technician[0]?.visible).toBe(false);
    expect(visual.profileGroups.optic_marksman[0]?.visible).toBe(true);
    expect(visual.profileGroups.optic_marksman[1]?.visible).toBe(true);

    syncHeroChassisProfile(visual, 'vanguard_breacher');
    expect(visual.activeProfile).toBe('vanguard_breacher');
    expect(visual.profileGroups.vanguard_breacher[0]?.visible).toBe(true);
    expect(visual.profileGroups.optic_marksman[0]?.visible).toBe(false);
  });

  test('is a safe no-op when visual is null or profile is unchanged', () => {
    expect(() => syncHeroChassisProfile(null, 'arc_technician')).not.toThrow();
    const visual = makeStubHeroVisual();
    syncHeroChassisProfile(visual, 'vanguard_breacher');
    expect(visual.profileGroups.vanguard_breacher[0]?.visible).toBe(true);
  });
});
