/** Map marker of an announced rogue inspector, gone when the rival is beaten. */
import type { InspectorHudState } from '../../contracts/inspectorHud';
import { inspectorText } from '../../contracts/strings/rogueInspectors';
import { type MapMarker, registerMapMarkerProvider } from './registry';

const LOOK = { color: '#ff8a5c', shape: 'star' } as const;

export function inspectorMarkers(rival: InspectorHudState | null): MapMarker[] {
  if (!rival || rival.phase === 'beaten') return [];
  return [
    {
      id: 'rogue-inspector',
      x: rival.x,
      z: rival.z,
      category: 'inspector',
      label: inspectorText.title,
      visibility: 'always',
      rimPointer: true,
      priority: 5,
      ...LOOK,
    },
  ];
}

/** Listed in the legend only while a rival is announced. */
export function createInspectorMarkerSource() {
  let current: InspectorHudState | null = null;
  let remove: (() => void) | null = null;
  const unlist = () => {
    remove?.();
    remove = null;
  };
  return {
    update(rival: InspectorHudState | null): void {
      current = rival;
      if (inspectorMarkers(rival).length === 0) unlist();
      else
        remove ??= registerMapMarkerProvider({
          id: 'rogue-inspector',
          label: inspectorText.title,
          category: 'inspector',
          ...LOOK,
          getMarkers: () => inspectorMarkers(current),
        });
    },
    dispose: unlist,
  };
}
