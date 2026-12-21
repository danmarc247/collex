# test-hooks Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Hooks are present only for tests and development
`window.__game` SHALL exist when the URL has `test=1` or the build is a development build, and SHALL NOT exist in a production page without `test=1`.

#### Scenario: Test page
- **WHEN** `/?test=1` is opened
- **THEN** `window.__game` exists at once, with `ready` false until the game is built

#### Scenario: Production page
- **WHEN** the production build is opened without `test=1`
- **THEN** `window.__game` is undefined

### Requirement: Hook contract
The hooks SHALL be ready, error, snapshot(), step(n), frame(), setActions(a), setCamera(name), bench(frames) and probe(). Before the game is built, snapshot SHALL throw and the others SHALL do nothing.

#### Scenario: Ready
- **WHEN** boot has finished
- **THEN** `ready` is true and `error` is null

#### Scenario: Exact stepping
- **WHEN** `step(120)` is called
- **THEN** the snapshot's tick rose by 120 and nothing was rendered

#### Scenario: One frame
- **WHEN** `await frame()` is called
- **THEN** the tick rose by 1 and one frame was drawn on the next animation frame

#### Scenario: Snapshot content
- **WHEN** a snapshot is taken
- **THEN** it holds the simulation summary plus flow, backend (webgpu or webgl2), draw calls and triangles, and no timing

#### Scenario: Probe
- **WHEN** probe is called
- **THEN** it returns the nearest living enemy with its distance and wake state, all stations with their distance, whether the exit is open and the open station

### Requirement: Held actions
Actions set through setActions SHALL stay held for every following step, except dodge, interact and the command list, which SHALL apply to one step only.

#### Scenario: Walking
- **WHEN** setActions sets moveX to 1 and 60 steps run
- **THEN** the player kept moving for all 60 steps

#### Scenario: Dodge fires once
- **WHEN** setActions sets dodge true and two steps run
- **THEN** exactly one dodge starts

### Requirement: Deterministic time in test mode
With `test=1` the loop SHALL not run on wall-clock time: no real-time loop starts, the flow starts in playing, autosave and storage are off, and only the hooks advance the simulation.

#### Scenario: Idle page
- **WHEN** a test page waits two seconds without a hook call
- **THEN** the tick has not changed

#### Scenario: Same steps, same snapshot
- **WHEN** two fresh pages with the same URL run the same steps and actions
- **THEN** their snapshots are equal

### Requirement: Boot URL parameters
The boot URL SHALL accept test (1), forceWebGL (1), seed (integer, 1 when missing or 0), scene (reference, hub, tenement, foundry or stacks; any other value means the default hub), quality (minimal, low, mid, high, ultra), collapse (1) and tileset (a tileset id).

#### Scenario: Default seed
- **WHEN** the URL has no seed
- **THEN** the master seed is 1

#### Scenario: Unknown scene
- **WHEN** the URL has `scene=nowhere`
- **THEN** the game starts in the hub

#### Scenario: Sector boots on the fallback
- **WHEN** `/?test=1&seed=7&scene=tenement&forceWebGL=1` is opened
- **THEN** `ready` becomes true, `error` is null and the backend is webgl2

#### Reference: Boot URL parameters

| Parameter | Effect |
|---|---|
| `test=1` | hooks, fixed time, low tier, no saves |
| `forceWebGL=1` | WebGL 2 fallback backend |
| `seed=7` | master seed 7 |
| `scene=tenement` | start in that scene |
| `quality=ultra` | force a tier, also in test mode |
| `collapse=1` | collapse preview |
| `tileset=<id>` | force a regional tileset (see regional-tilesets) |

### Requirement: Camera names through the hook
setCamera SHALL accept hero, top, low and play, SHALL wait for a level rebuild to finish, then place the camera at once and draw one frame. Any other name SHALL reject with an error that names it and leave the camera unchanged.

#### Scenario: Hero view
- **WHEN** `await setCamera('hero')` runs
- **THEN** the camera is placed at the hero view without smoothing

#### Scenario: Unknown name
- **WHEN** `setCamera('sideways')` is called
- **THEN** it rejects with `unknown camera: sideways`

### Requirement: One crash path
Any uncaught error or unhandled rejection or lost graphics device SHALL set the hook `error` to the message once, and show the crash overlay with a reload button.

#### Scenario: Crash recorded
- **WHEN** the renderer reports a lost device
- **THEN** `error` holds `device lost: <message>` and the overlay is shown

#### Scenario: First error stays
- **WHEN** a second error follows the first
- **THEN** `error` still holds the first message
