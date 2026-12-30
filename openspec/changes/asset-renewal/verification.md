# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Missing entry | Planned | open | Open |
| Closing check | Planned | open | Open |
| Object beside an enemy | Planned | open | Open |
| Same replay | Planned | open | Open |
| Full fight | Planned | open | Open |

## Stations, lamps, traps and floor devices (tasks 2.3 and 2.4, first delivery)

| What | Evidence |
|---|---|
| Space, triangle limits, far versions, light of every rebuilt part | `tests/unit/view/kit/equipmentParts.test.ts` against `scripts/blender/kit/footprints.json` |
| Soft normals of bent parts | `tests/unit/view/kit/softNormals.test.ts` |
| Four counters share one picture and one material | `tests/unit/view/stationAtlas.test.ts` |
| Download of every place | `tests/unit/content/sectorCompleteness.test.ts` |
| Look | Debug → REVIEW `service-*`, pictures in `review/2026-12-30/stations/pass2/{before,after}` |

Open for the second delivery: shared furniture, service drops, training targets and the Zone centrepieces.
