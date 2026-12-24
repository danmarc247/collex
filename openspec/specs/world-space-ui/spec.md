# world-space-ui Specification

## Purpose

Defines the reusable, renderer-safe world-space UI boundary, TSL screen material, dirty-flagged canvas rendering, resource disposal, and deterministic simulation isolation for Collex.

## Requirements

### Requirement: Swappable WorldSpaceUIAdapter Boundary
The system SHALL separate ECS state projection (`TerminalReadModel`), presentation logic (`TerminalPresentation`), and Three.js rendering behind an explicit `WorldSpaceUIAdapter` interface (`mount`, `update`, `setVisible`, `setFocused`, `resize`, `dispose`).

#### Scenario: Adapter skips GPU texture upload while unchanged
- **WHEN** `adapter.update(presentation)` is called repeatedly with an unchanged presentation revision
- **THEN** the adapter performs zero Canvas 2D redraws and zero GPU texture uploads
- **AND** TSL animation uniforms update without recreating materials or textures

#### Scenario: Adapter handles invalid or missing read-model inputs defensively
- **WHEN** the read-model builder receives incomplete or out-of-range simulation values
- **THEN** it produces a clamped, deterministic `TerminalReadModel` without throwing
- **AND** no authoritative simulation state is mutated

### Requirement: WebGPU and WebGL2 Renderer Compliance
World-space UI materials SHALL import only from `three/webgpu` and `three/tsl`, using `NodeMaterial` slots with bounded emissive output, and SHALL NOT use `WebGLRenderer`, `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, or raw GLSL.

#### Scenario: Renderer fallback parity under forceWebGL=1
- **WHEN** the game boots in Outpost-04 with `?forceWebGL=1`
- **THEN** the world-space terminal renders without shader or renderer errors
- **AND** all required terminal content remains readable and interactive

#### Scenario: Reading the terminal
- **WHEN** Unit K-04 uses the terminal
- **THEN** the picture is sharp at the screen
- **AND** neither K-04 nor a crew member within 3 m of K-04 is drawn, so nobody covers the text
- **AND** all of them and the focus on K-04 are back when the terminal is left

### Requirement: Explicit Resource Disposal and Scene Reload Safety
Every world-space UI instance SHALL release all owned geometries, textures, materials, subscriptions, and DOM mirror elements when disposed on scene transition or teardown.

#### Scenario: Resource disposal on scene exit
- **WHEN** a terminal has been initialized and activated and the player leaves the scene
- **THEN** terminal GPU resources are disposed
- **AND** interaction subscriptions and input capture ownership are released
- **AND** re-entering the scene initializes a clean terminal without leaks

### Requirement: Deterministic Simulation Isolation
World-space UI rendering and interaction state SHALL NOT mutate ECS traits directly or consume simulation RNG.

#### Scenario: Deterministic simulation with and without terminal rendering
- **WHEN** identical simulation seeds and input sequences execute with and without terminal rendering attached
- **THEN** equivalent gameplay actions produce identical simulation state
- **AND** rendering does not consume simulation randomness
