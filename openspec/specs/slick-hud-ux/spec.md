# slick-hud-ux Specification

## Purpose

TBD - created by archiving change slick-animated-hud-and-ux-overhaul. Update Purpose after archive.

## Requirements

### Requirement: Unified XState v5 Overlay and Focus Coordinator
A single XState v5 machine in `src/game/hud/overlayMachine.ts` SHALL coordinate all overlays (`inventory`, `station`, `localMap`, `worldMap`, `settings`, `conversation`, `debug`) with one mutual-exclusion stack, one deterministic `Escape` dismissal chain, shared modal backdrop-click dismissal, focus capture/restoration, and zero overlapping or stuck panels.

#### Scenario: Opening an overlay replaces or closes prior overlay without overlap
- **WHEN** `inventory` is open and the player opens `worldMap`, `station`, or `localMap`
- **THEN** the coordinator transitions directly to the requested overlay and sets all other overlay dialogs `hidden` with zero simultaneous open dialogs

#### Scenario: Backdrop click and Escape dismiss the active overlay in deterministic order
- **WHEN** any modal overlay (`inventory`, `station`, `localMap`, `worldMap`, `settings`, `conversation`, `debug`) is active and the player clicks the modal backdrop or presses `Escape`
- **THEN** the coordinator closes the active overlay cleanly, restores focus to the triggering element when connected, and emits `close` UI audio

#### Scenario: Test hook and capturesInput reflect unified coordinator state
- **WHEN** any overlay state in `overlayMachine` is active or `flow !== 'playing'`
- **THEN** `hud.capturesInput()` returns `true` and the HUD root `data-overlay` attribute matches the active machine state

### Requirement: Logarithmic Motion Language and Numeric Roll-Ups
Dialog and panel reveals SHALL run fast logarithmic `expo.out` transitions (`160–240 ms`) via `src/engine/gsapUi.ts` and `src/engine/motion.ts`, cancelling prior tweens on target reuse. Conversation lines and choices SHALL stagger cleanly, and HUD counters (HP, Scrip, XP, Compliance, Friction) SHALL roll smoothly via `animateScalar` without mutating ECS state.

#### Scenario: Dialog and conversation opens use 160-240ms expo.out reveals without stale tweens
- **WHEN** a dialog or conversation opens, closes, and re-opens rapidly with reduced motion off
- **THEN** active reveal durations stay within `160–240 ms` using `expo.out`, prior tweens are cancelled before restart, and the dialog remains interactive on frame zero

#### Scenario: Currency and vital counters animate smoothly toward updated store values
- **WHEN** Scrip, HP, XP, Compliance, or Friction updates in `HudStore` while reduced motion is off
- **THEN** `rollCounter` interpolates displayed digits smoothly via `animateScalar` without modifying `HudState` or ECS traits

### Requirement: Tactile Controls and Immediate Denial Feedback
Interactive HUD buttons and hotbar slots SHALL provide crisp hover and press micro-feedback (`<= 120 ms`) and visible keycap affordances. Activating any disabled or unaffordable action (`aria-disabled="true"`, empty stim, insufficient Scrip) SHALL trigger immediate visual denial pulse/shake and `deny` UI audio, with zero silent dead clicks.

#### Scenario: Disabled or unaffordable button click triggers visual and audio denial feedback
- **WHEN** the player clicks a disabled shop/craft button (`aria-disabled="true"`) or an empty `Q` stim slot
- **THEN** the control triggers the visual denial feedback (`is-denied` pulse and shake) and emits `intents.uiSound('deny')` without mutating inventory or currencies

#### Scenario: Hotbar and panel actions respond to visible hotkey affordances
- **WHEN** the player views the hotbar, conversation choices, or overlay headers and invokes a shown keycap (`Q`, `I`, `M`, `N`, `1–4`, `Escape`)
- **THEN** the matching keycap is visible in the UI and triggers the exact bound HUD or command intent

### Requirement: Minimum 12px Typography and Swiss-Brutalist Grid
Every visible HUD, dialog, minimap, inventory, station, and debug element SHALL enforce a `>= 12px` computed font-size floor (at `textScale = 1`) and align to a shared `4px`/`8px` Swiss-brutalist CSS grid. Persistent onboarding hints SHALL auto-hide after initial movement or overlay use, while barks, pickups, and level-ups share one compact toast stack.

#### Scenario: All rendered HUD and overlay text enforces a 12px minimum font floor
- **WHEN** the playing HUD and each overlay (`inventory`, `station`, `localMap`, `worldMap`, `settings`, `conversation`, `debug`) are rendered at `textScale = 1`
- **THEN** every visible text element computes to `fontSize >= 12px`

#### Scenario: Onboarding hints auto-hide and event notifications use compact toast stack
- **WHEN** the player moves or opens an overlay after spawn, and pickup/bark/level-up events arrive
- **THEN** the bottom onboarding hints strip hides cleanly and notifications render in one bounded toast stack (`<= 2` items) without overlapping the prompt or hotbar

### Requirement: Reduced-Motion and Test-Mode Instant Parity
When `?test=1`, `settings.reducedMotion`, or OS `prefers-reduced-motion: reduce` is active, all GSAP timelines, Motion.dev panel clips, counter roll-ups, and denial shakes SHALL bypass animation frames and snap immediately to final layout, opacity `1`, and exact numeric values with zero frame lag.

#### Scenario: Test mode and reduced motion snap counters and overlays immediately
- **WHEN** `?test=1` or `settings.reducedMotion = true` is active and an overlay opens, a counter updates, or a disabled control is clicked
- **THEN** `panelMotionStarted()` stays `0`, counters display the exact target value immediately, and overlays settle at opacity `1` with zero active animation timers
