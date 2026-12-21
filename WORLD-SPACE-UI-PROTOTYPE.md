# Establish a Diegetic World-Space UI Prototype for Collex

## 1. Objective

Design, specify, implement and evaluate a prototype for interactive, diegetic, world-space user interfaces in Collex.

The prototype shall introduce a physically situated, interactive terminal in Outpost-04 that demonstrates how interfaces can become part of the game world, its mechanics and its narrative.

The implementation must establish whether a reusable world-space UI architecture is technically viable within Collex's existing Three.js WebGPU architecture.

This is an experimental vertical slice. Keep adoption decisions reversible until the evaluation is complete.

Prioritize architectural integrity, visual quality, interaction quality, performance and maintainability.

## 2. Engineering workflow

Before implementation, read:

- `AGENTS.md`
- `AGENT_HANDOFF.md`
- `INTENTION.md`
- `GAME.md`
- `ARCHITECTURE.md`
- `docs/design-bible.md`
- `docs/agentic-engineering.md`

Load the applicable project skills, including Superpowers, intelligence routing, OpenSpec, Beads, impact analysis, Three.js WebGPU TSL, UI input accessibility, game feel, look and lighting, performance budgets, testing and verification.

Inspect the existing implementation of:

- Outpost-04
- Interactive stations
- Input routing
- HUD and inventory
- Camera management
- Rendering and material architecture
- ECS state
- Narrative and Ink integration
- Rating, Compliance and Entropy
- Asset loading and disposal
- Content plugin registry
- Semantic dependency tracking
- Evidence reconciliation

Establish the current baseline before proposing changes.

## 3. OpenSpec and Beads

Create an OpenSpec change named:

```text
diegetic-world-space-ui-prototype
```

Produce:

```text
openspec/changes/diegetic-world-space-ui-prototype/
├── proposal.md
├── design.md
├── tasks.md
├── verification.md
└── specs/
    ├── world-space-ui/
    │   └── spec.md
    ├── outpost-terminal/
    │   └── spec.md
    └── world-space-interaction/
        └── spec.md
```

Automatically decompose the change into Beads:

```bash
node scripts/spec-beads-bridge.ts import \
  diegetic-world-space-ui-prototype --apply
```

Model prerequisites, dependencies, parallelizable tasks, integration gates and acceptance criteria.

This introduces a potential new subsystem and external dependencies. Complete the specification, architectural evaluation and Beads decomposition first. Obtain owner approval before installing new packages or implementing the subsystem.

## 4. Technology evaluation

Investigate the following libraries using their current documentation, published packages, source code, examples and issue trackers.

### 4.1 pmndrs/uikit

- https://github.com/pmndrs/uikit
- https://pmndrs.github.io/uikit/

Investigate:

- `@pmndrs/uikit`
- `@pmndrs/uikit-default`
- `@pmndrs/uikit-horizon`
- Vanilla Three.js integration
- Layout and responsive sizing
- Text rendering
- Pointer interaction
- Clipping and scrolling
- Instancing and batching
- Theming
- Reactive updates
- WebGPU and WebGL2 compatibility
- Material implementation
- Resource disposal
- Dependency footprint

Evaluate the vanilla Three.js implementation independently of React Three Fiber.

Do not introduce React or React Three Fiber solely to support this prototype.

### 4.2 three-mesh-ui

- https://github.com/felixmariotto/three-mesh-ui

Investigate:

- Layout capabilities
- Text rendering
- Interaction model
- Component architecture
- Styling flexibility
- Performance
- Maintenance activity
- Renderer compatibility

The previously inspected implementation uses `ShaderMaterial`, which conflicts with Collex's renderer architecture.

Verify whether a newer compatible implementation exists.

Reject incompatible versions. Do not introduce a secondary WebGL renderer, compatibility renderer or an unmaintained fork to accommodate this library.

### 4.3 pmndrs/glyph

- https://github.com/pmndrs/glyph

Investigate its availability, maturity and suitability for:

- GPU-accelerated text
- TSL integration
- WebGPU-compatible glyph rendering
- Distance-independent text quality
- Dynamic text updates
- Font loading
- Batching
- Memory management
- WebGL2 fallback

Evaluate whether it can provide the text foundation for a lightweight native implementation.

### 4.4 pmndrs pointer events

- https://github.com/pmndrs/xr
- `@pmndrs/pointer-events`

Evaluate independently:

- Ray-based interaction
- Pointer capture
- Hover and selection
- Event propagation
- Interaction with existing input routing
- Occlusion handling
- Camera movement
- Dependency footprint

XR functionality is outside the scope of this prototype.

### 4.5 Native Three.js implementation

Establish a native baseline using:

- `three/webgpu`
- `three/tsl`
- Node materials
- `CanvasTexture`
- Plane geometry
- Native raycasting
- UV-coordinate interaction
- Existing HTML Canvas 2D capabilities where appropriate

Investigate an approach that renders a structured interface into a texture displayed on a physical screen within the game world.

The native approach must remain a genuine candidate throughout the evaluation.

### 4.6 Architecture alternatives

Compare at least these four strategies:

| Strategy | Description |
|---|---|
| A | Vanilla pmndrs/uikit |
| B | Native Three.js with CanvasTexture and TSL |
| C | Native Three.js with a compatible GPU text library |
| D | three-mesh-ui, conditional on renderer compatibility |

Evaluate complementary libraries independently where appropriate.

Avoid combining competing component frameworks without a demonstrated technical advantage.

## 5. Technology selection criteria

Apply the following mandatory gates.

- Compatible with the repository's pinned Three.js version.
- Compatible with `WebGPURenderer`.
- Compatible with `?forceWebGL=1`.
- No `WebGLRenderer`.
- No `ShaderMaterial`.
- No `RawShaderMaterial`.
- No `onBeforeCompile`.
- No raw GLSL.
- No second rendering context.
- No modifications to Three.js internals.
- No simulation dependency on the DOM or Three.js.
- Compatible with the project's licensing requirements.
- No mandatory external runtime services.
- Deterministic game-state behaviour.
- Explicit lifecycle and resource disposal.
- Compatible with existing performance budgets.

Disqualify any candidate that fails a mandatory gate.

Score the remaining candidates consistently.

| Criterion | Weight |
|---|---:|
| Renderer compatibility and reliability | 20% |
| Runtime performance | 15% |
| Architectural integration | 15% |
| Interaction quality | 10% |
| Visual and typography quality | 10% |
| Maintainability | 10% |
| Dependency footprint | 5% |
| Accessibility | 5% |
| Testability | 5% |
| Project maturity and maintenance | 5% |

Document verified facts, experimental findings, assumptions and unresolved questions separately.

Do not select a winner before collecting evidence.

## 6. Prototype concept

### Outpost-04 — Compliance Terminal

Introduce a physical interactive terminal within the existing Outpost-04 environment.

The terminal belongs to the same industrial, bureaucratic and technologically oppressive visual language as the surrounding world.

Its initial purpose is to allow Unit K-04 to inspect his operational status.

The terminal should feel like a machine that exists independently of the player.

### Physical presentation

The terminal should demonstrate:

- A physical casing and mounting structure.
- A readable illuminated display.
- Subtle emissive elements.
- Industrial construction.
- Existing Outpost material language.
- Environmental reflections where supported.
- Physical interaction distance.
- Perspective-correct rendering.
- Correct depth testing and occlusion.
- Subtle idle animation.
- A recognizable interaction affordance.

Reuse existing assets and procedural geometry where possible.

Do not acquire new external assets without following the project's asset sourcing rules.

### Visual language

Use the established Collex design vocabulary.

- Near-black industrial surfaces.
- Dirty white typography.
- Restrained cyan accents.
- Amber warnings.
- Red exceptional states.
- Thin geometric separators.
- Monospaced operational information.
- Subtle calibration marks.
- Controlled system interference.

Avoid generic futuristic decorative clutter.

The interface should remain readable at the intended gameplay camera distance.

## 7. Functional prototype

Implement the following interface states.

### State A — Idle

The terminal displays a low-intensity operational screen.

```text
OUTPOST-04
COMPLIANCE AUTHORITY

SYSTEM ONLINE

AWAITING OPERATIVE
```

### State B — Proximity

When K-04 enters interaction range:

- Increase display intensity.
- Reveal an interaction affordance.
- Provide restrained visual feedback.
- Use the existing interaction action.
- Respect existing interaction priorities.

### State C — Active

The player can activate and navigate the terminal.

Illustrative content:

```text
┌──────────────────────────────────────┐
│ OUTPOST-04        COMPLIANCE AUTH.   │
├──────────────────────────────────────┤
│                                      │
│ OPERATIVE             UNIT K-04      │
│ CLEARANCE             LEVEL 01       │
│ INTEGRITY             100 / 100      │
│                                      │
│ COMPLIANCE            92%            │
│ ENTROPY               08%            │
│                                      │
├──────────────────────────────────────┤
│                                      │
│  > OPERATIONAL RECORD                │
│    EQUIPMENT REGISTER                │
│    SECTOR DIRECTIVES                 │
│    DISCONNECT                        │
│                                      │
└──────────────────────────────────────┘
```

All displayed gameplay values must come from actual game state. The values above are illustrative.

### State D — Submenus

Provide three functional read-only views.

**Operational Record**

- Current player statistics.
- Existing rating information.
- Relevant progression information.
- Existing operational history where available.

**Equipment Register**

- Current equipped items.
- Item names.
- Relevant attributes.
- Rarity information.

**Sector Directives**

- Current progression objective.
- Available sector information.
- Existing mission or narrative information.

Avoid introducing new economic transactions or progression mechanics during the prototype.

### State E — Disconnection

Support:

- Explicit disconnect.
- Escape action.
- Leaving interaction range.
- Scene transition.
- Player incapacitation where applicable.
- Opening mutually exclusive interfaces.

Restore camera, input ownership and interaction state cleanly.

## 8. Narrative experiment

Evaluate whether the terminal can participate in Collex's central narrative premise.

The world initially presents itself as a coherent operational reality. Increasing Entropy may expose inconsistencies.

Demonstrate an optional, feature-flagged narrative presentation variant.

| Entropy | Presentation experiment |
|---|---|
| Low | Stable operational information |
| Moderate | Minor inconsistencies and unexpected corrections |
| High | Contradictory records and unauthorized fragments |
| Extreme | Brief exposure of information outside K-04's permitted understanding |

Illustrative fragments:

```text
OPERATIVE RESPONSE WITHIN EXPECTED PARAMETERS
```

```text
PREDICTED MOVEMENT SEQUENCE EXCEEDED
```

```text
OBSERVATION RECORD CORRUPTED
```

```text
THIS INTERFACE WAS NOT INTENDED FOR YOU
```

These are experimental examples. Do not establish new canonical story facts without reconciling them with the design bible, existing Ink narrative and owner decisions.

Preserve mystery. Avoid prematurely revealing the central story premise.

Verify that narrative interference never compromises essential usability, accessibility or accurate presentation of gameplay-critical information.

## 9. Architecture

Design a reusable boundary between domain state, presentation and rendering.

```mermaid
flowchart TD
    A[ECS and domain state] --> B[Terminal read model]
    B --> C[Presentation model]
    C --> D[World-space UI adapter]
    D --> E[WebGPU renderer]

    F[Input actions] --> G[Interaction controller]
    G --> H[Domain commands]
    H --> A

    G --> C
```

The implementation should allow the selected rendering library to be replaced without modifying gameplay systems.

### Proposed responsibilities

| Component | Responsibility |
|---|---|
| `TerminalReadModel` | Immutable projection of relevant gameplay state |
| `TerminalPresentation` | Content, formatting and navigation state |
| `WorldSpaceUIAdapter` | Rendering-library abstraction |
| `TerminalInteractionController` | Focus, input and interaction lifecycle |
| `TerminalView` | Physical geometry and visual presentation |
| `TerminalTheme` | Typography, spacing and visual tokens |

Treat these as candidate abstractions. Reuse existing architecture wherever possible.

### Candidate interface

```typescript
interface WorldSpaceUIAdapter {
  mount(): void;

  update(model: TerminalReadModel): void;

  setVisible(visible: boolean): void;

  setFocused(focused: boolean): void;

  resize(width: number, height: number): void;

  dispose(): void;
}
```

The actual interface must follow the repository's established lifecycle, typing and dependency conventions.

### Architectural constraints

- Keep ECS simulation independent of rendering.
- Never store authoritative game state in UI components.
- Route user intentions through existing action and command boundaries.
- Keep third-party component types inside adapters.
- Prevent renderer objects from entering simulation state.
- Avoid introducing a second global application store.
- Avoid per-frame reconstruction of unchanged interfaces.
- Dispose of textures, materials, geometry, subscriptions and listeners.
- Support scene unloading and re-entry.
- Keep experimental components removable.

## 10. Interaction design

Support the existing game interaction model.

Evaluate:

- Mouse pointer interaction.
- Keyboard navigation.
- Existing interaction and cancellation actions.
- Camera movement during proximity.
- Pointer capture during interaction.
- Interaction priority between overlapping objects.
- Focus restoration.
- Screen resolution changes.
- Browser focus loss.
- Accessibility and reduced motion.

Do not allow terminal interaction to accidentally trigger:

- Weapon attacks.
- Movement commands.
- Equipment activation.
- Skill usage.
- Inventory shortcuts.
- Unintended interaction with surrounding objects.

Determine whether the existing camera should remain unchanged, move closer to the terminal or adopt a dedicated interaction framing.

Prototype the least disruptive solution first.

Provide an accessible alternative presentation using the existing HTML/CSS infrastructure where necessary.

## 11. Performance requirements

Measure the incremental cost against an identical baseline scene.

Use fixed seeds, camera positions, viewport sizes and input sequences.

Collect:

| Metric | Measurement |
|---|---|
| Draw calls | Increment over baseline |
| Triangles | Increment over baseline |
| GPU memory | Additional allocations where measurable |
| Texture memory | Allocated texture sizes |
| CPU frame time | Median and p95 |
| GPU frame time | Where supported |
| Interaction latency | Input to visible response |
| Initial load | Additional transfer and initialization |
| Bundle size | Additional compressed and uncompressed bytes |
| Memory retention | Repeated interaction and scene transitions |
| Idle cost | Unchanged terminal |
| Scaling | 1, 5 and 20 terminals in an isolated benchmark |

Investigate these provisional prototype targets:

- No more than five additional draw calls for one ordinary terminal.
- No continuous texture uploads while the display is unchanged.
- No unnecessary layout calculations during idle frames.
- No retained resources after disposal.
- No measurable unbounded memory growth.
- No violation of existing `GAME.md` performance budgets.

Document any deviations and their causes.

Benchmark WebGPU and forced WebGL2 separately.

Use WSL software rendering for compatibility testing where necessary. Collect hardware-accelerated measurements on appropriate hardware before drawing GPU performance conclusions.

## 12. BDD acceptance scenarios

Express these scenarios in the project's OpenSpec format and implement corresponding automated tests.

### Scenario — Terminal becomes available

```gherkin
Given K-04 is outside the terminal interaction range
When K-04 enters the interaction range
Then the terminal indicates availability
And the existing interaction action becomes available
And gameplay state remains unchanged
```

### Scenario — Terminal displays authoritative state

```gherkin
Given K-04 has an existing equipment inventory
When the equipment register is opened
Then the displayed equipment matches the authoritative inventory
And no inventory item is modified
```

### Scenario — Terminal captures interaction

```gherkin
Given the terminal is active
When the player confirms a menu selection
Then the selected menu opens
And no weapon attack is triggered
And no movement command is issued
```

### Scenario — Terminal disconnects

```gherkin
Given the terminal is active
When the player cancels interaction
Then the terminal returns to its idle or proximity state
And gameplay input is restored
And the previous camera state is restored
```

### Scenario — Entropy changes presentation

```gherkin
Given the narrative experiment is enabled
And the player has entered a configured Entropy state
When the terminal is activated
Then the corresponding presentation variant is displayed
And authoritative gameplay values remain accurate
```

### Scenario — Renderer fallback

```gherkin
Given the game has started with forceWebGL=1
When the player activates the terminal
Then all required terminal content is readable
And interaction remains functional
And no shader or renderer errors occur
```

### Scenario — Resource disposal

```gherkin
Given a terminal has been initialized and activated
When the player leaves the scene
Then terminal resources are released
And interaction subscriptions are removed
And no stale input ownership remains
```

### Scenario — Deterministic simulation

```gherkin
Given identical simulation seeds and input sequences
When the simulation runs with and without terminal rendering
Then equivalent gameplay actions produce identical simulation state
And rendering does not consume simulation randomness
```

Also cover:

- Repeated opening and closing.
- Occlusion.
- Camera rotation.
- Pointer movement outside the terminal.
- Rapid activation and cancellation.
- Window resizing.
- Scene reload.
- Multiple terminals.
- Missing fonts or unavailable resources.
- Invalid read-model input.
- Reduced-motion preferences.
- Keyboard-only operation.

## 13. Semantic dependency tracking

Use the prototype as a practical application of the existing semantic dependency infrastructure.

Investigate and register relevant relationships such as:

```text
Run.friction
    → TerminalReadModel.entropy
    → Narrative presentation variant

Inventory.equipped
    → Equipment register
    → Terminal presentation

Progression.currentSector
    → Sector directives

Terminal interaction
    → Input ownership
    → Suppression of combat actions

Camera state
    → Interaction framing
    → Pointer hit testing

Scene lifecycle
    → Terminal lifecycle
    → GPU resource disposal
```

Distinguish between read dependencies, behavioural dependencies, presentation dependencies and resource-lifecycle dependencies.

Explicitly verify the absence of unintended reverse dependencies.

In particular, changing the visual representation of Entropy must not alter:

- Friction accumulation.
- Elite promotion probability.
- Loot distribution.
- Enemy behaviour.
- Simulation timing.
- Save-state contents.

Run the existing impact planner and compare its predictions with observed test dependencies.

Record any missed dependencies as separate Beads issues.

## 14. Evidence and verification

Integrate with the existing evidence collection and reconciliation infrastructure.

Every acceptance scenario must reference:

- Stable scenario identity.
- OpenSpec change.
- Associated Beads task.
- Verification target.
- Git revision.
- Execution environment.
- Test result.
- Relevant evidence artifact.
- Evidence freshness.

Use:

```bash
npm run impact
npm run architecture:check
npm run typecheck
npm run lint
npm test
npm run test:browser
npm run build
npm run e2e
npm run health
```

Run the applicable evidence collection, validation, reconciliation and OPA policy commands using their installed interfaces.

Run `npm run verify` before claiming implementation completion.

Record pre-existing failures separately from prototype regressions.

Never fabricate verification evidence or mark a manual visual acceptance criterion as automatically approved.

## 15. Visual review deliverables

Provide a review gallery containing:

1. Existing Outpost-04 baseline.
2. Terminal integrated into the environment.
3. Terminal idle state.
4. Proximity indication.
5. Active terminal.
6. Equipment register.
7. Operational record.
8. Narrative interference variant.
9. Terminal viewed from an oblique angle.
10. WebGL2 fallback comparison.
11. WebGPU comparison where available.
12. Multiple-terminal performance scene.

Provide a short interaction recording where supported.

Include comparisons at:

- 1280 × 720
- 1920 × 1080
- 2560 × 1440

Request owner approval for appearance, interaction feel, readability and narrative appropriateness.

## 16. Architectural decision record

Create an ADR using the repository's established conventions.

Suggested title:

```text
World-Space UI Rendering and Interaction Strategy
```

Document:

- Context and requirements.
- Evaluated libraries and exact versions.
- Compatibility findings.
- Licensing.
- Rejected alternatives.
- Experimental results.
- Performance measurements.
- Dependency implications.
- Accessibility considerations.
- Recommended implementation.
- Known limitations.
- Migration and removal strategy.
- Conditions that would justify reconsidering the decision.

Provide an explicit recommendation from the following outcomes:

- Adopt a compatible external UI framework.
- Adopt a native CanvasTexture and TSL implementation.
- Adopt a hybrid native implementation with a specialized text library.
- Retain the prototype for further evaluation.
- Reject world-space UI adoption for the current architecture.

A technically justified rejection is a valid outcome.

## 17. Execution phases

| Phase | Deliverable |
|---|---|
| P0 | Repository analysis and current performance baseline |
| P1 | Technology research and compatibility matrix |
| P2 | OpenSpec proposal, design, scenarios and Beads decomposition |
| **Approval gate** | **Owner approves experimental implementation and dependencies** |
| P3 | Native rendering reference prototype |
| P4 | Compatible library comparison prototype |
| P5 | Outpost terminal integration |
| P6 | Interaction, accessibility and lifecycle verification |
| P7 | Narrative presentation experiment |
| P8 | Semantic dependency analysis and evidence reconciliation |
| P9 | Performance benchmarks and visual review gallery |
| P10 | ADR, recommendation and cleanup |

Use the existing agent coordination infrastructure for independent research and verification where supported.

Keep one responsible lead agent. Define explicit file ownership and shared contracts before parallel implementation.

Work on `main` according to the current repository rules. Do not create branches, pull requests or push without authorization.

## 18. Definition of done

The experiment is complete when:

- The available technology choices have been evaluated against consistent criteria.
- Mandatory renderer compatibility has been demonstrated.
- At least one functioning world-space terminal exists.
- Gameplay simulation remains isolated.
- Terminal interaction is functional and reversible.
- Performance and resource lifecycle have been measured.
- Automated acceptance scenarios have been executed.
- Semantic dependencies have been recorded.
- Evidence has been reconciled.
- Visual review artifacts are available.
- An architectural recommendation is documented.
- Rejected experimental dependencies and disposable implementations have been removed.
- The owner retains final visual and architectural adoption authority.

## 19. Initial instruction

**Begin with P0 through P2 only.**

Return the technology assessment, proposed architecture, OpenSpec change, automatically decomposed Beads graph, anticipated dependency footprint and preliminary recommendation.

Do not install experimental packages or begin implementation until the owner has reviewed the proposed approach.
