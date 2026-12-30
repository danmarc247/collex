# orbital-glitch-transitions Specification

## MODIFIED Requirements

### Requirement: Intro Loader Integration
The system SHALL render the orbital glitch variants, one after the other, inside the loading circle in `src/game/overlays/loadingCircle/`.

#### Scenario: Boot Loader Rendering
- **WHEN** the loading circle is shown and progress advances
- **THEN** each variant and its glitch profile render in approved palette colors
