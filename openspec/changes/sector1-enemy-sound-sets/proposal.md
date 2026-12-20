# Proposal: Sector 1 Enemy Sound Sets

## Goal
Give all Sector 1 base enemies (`standin`, `runner`, `drone`, `enforcer`, `heretic`), the Sector 1 Boss (`ochre_sovereign`), and the 6 Rare / Elite affixes (`thermal_slag`, `arc_conductor`, `corrosive_leak`, `armored_bulwark`, `pack_commander`, `volatile_sump`) complete, unique procedural ZzFX/noise sound sets (`aggro`, `attack`, `hurt`, `move`, boss phase/telegraph/attack/death cues, and affix trigger/aura/explosion cues) so that combat encounters have immersive auditory feedback.

## Motivation
Currently, Sector 1 enemies only fall back to generic or shared `telegraph_*` and `death_*` sounds, with no distinct audio identity for aggro detection, physical strikes, pain reactions, subtle movements, boss phases, or rare elite affixes. Adding rich, procedural audio synthesis recipes ensures consistent feedback across both WebGPU and WebGL 2 fallback pathways without heavy external audio files.

## Scope
- Define procedural sound recipes in `src/engine/audio/sounds.ts` for:
  - Base archetypes: `standin`, `runner`, `drone`, `enforcer`, `heretic` (`aggro_*`, `attack_*`, `hurt_*`, `move_*`)
  - Boss: `ochre_sovereign` (`telegraph_ochre_sovereign`, `attack_ochre_sovereign`, `phase_ochre_sovereign`, `death_ochre_sovereign`)
  - Rare affixes: `thermal_slag`, `arc_conductor`, `corrosive_leak`, `armored_bulwark`, `pack_commander`, `volatile_sump` (`affix:*`)
- Expand `eventKeys` routing in `sounds.ts` to map game events (`aggro:<kind>`, `attack:<kind>`, `hurt:<kind>`, `affix:<id>`) to their dedicated sound definitions.
