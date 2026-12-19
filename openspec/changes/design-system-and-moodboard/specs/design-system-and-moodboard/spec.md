# Spec: Design System and Moodboard

## Purpose
Define requirements for the design system and moodboard integration.

## ADDED Requirements

### Requirement: Void Framing and Palette
The UI and render viewport MUST use pure `#000000` matte void framing and 1px Swiss hairlines.

#### Scenario: Rendering void background and hairlines
- **GIVEN** the application boots
- **WHEN** the UI container is rendered
- **THEN** it uses pure `#000000` matte void framing and 1px Swiss hairlines.

### Requirement: Typography System
Typography MUST use `Bodoni Moda` for editorial headers, `Inter` for body copy, and `IBM Plex Mono` for telemetry and code.

#### Scenario: Applying typography tokens
- **GIVEN** text elements are rendered
- **WHEN** fonts are applied
- **THEN** `Bodoni Moda`, `Inter`, and `IBM Plex Mono` are loaded correctly.

### Requirement: Hard Sci-Fi Terminology
All UI strings and Installments I–II narrative text MUST use hard sci-fi framing with zero film-set or production terminology.

#### Scenario: Validating terminology
- **GIVEN** UI strings and narrative content
- **WHEN** text is audited
- **THEN** zero film-set or production terms are present.
