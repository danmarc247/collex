# Verification: Within-Zone Tension & Progression Escalation

## Scenario Mapping

| Scenario ID | Spec Requirement | Planned Verification Method |
|---|---|---|
| `S-01` | Baseline tension grows across deeper floors | Planned unit test (`tests/sim/zoneTension.test.ts`) |
| `S-02` | Boss arrival triggers peak climax tension | Planned unit test (`tests/sim/zoneTension.test.ts`) |
| `S-03` | Fog density scales with floor depth | Planned browser unit test (`tests/browser/zoneTensionVfx.test.ts`) |
| `S-04` | Reduced motion disables climax vignette pulse | Planned browser unit test (`tests/browser/zoneTensionVfx.test.ts`) |
| `S-05` | Procedural sub-bass and creaks scale with tension | Planned unit test (`tests/sim/zoneTensionAudio.test.ts`) |
| `S-06` | Boss arrival triggers alarm klaxon foley | Planned unit test (`tests/sim/zoneTensionAudio.test.ts`) |
| `S-07` | Music loop driver receives intensity updates | Planned unit test (`tests/engine/audioApi.test.ts`) |

## Automated Verification Command
```bash
export PATH="/opt/homebrew/bin:$HOME/.local/bin:$PATH" && npx openspec validate zone-tension-escalation-and-boss-climax --strict
```
