## ADDED Requirements

### Requirement: 4-Tier Residency Manifest
The asset streaming system SHALL manage assets via a 4-tier residency manifest (boot, critical, near, far) with exact byte sizes so loading progress is computed as loaded bytes divided by manifest bytes without fake timers.

#### Scenario: Real byte-accurate progress reporting
- **WHEN** assets are loaded dynamically according to the residency manifest
- **THEN** reported loading progress equals total loaded bytes divided by total manifest bytes exactly

### Requirement: GPU Compilation and Texture Upload Barrier
The asset pipeline MUST invoke renderer compileAsync and initTexture on hidden staging objects behind the orbitalTransitionOverlay before making any streamed mesh visible.

#### Scenario: Hidden staging before visibility
- **WHEN** a streamed asset completes background download and GPU upload
- **THEN** compileAsync and initTexture execute while the mesh remains hidden until fully compiled

### Requirement: Time-Sliced Frame Integration Queue
The engine SHALL integrate streamed assets via streamQueue.ts with a priority-sorted queue capped at 4.0 ms per animation frame to prevent frame hitches.

#### Scenario: Main thread frame time protection
- **WHEN** multiple streamed assets are integrated into the active scene simultaneously
- **THEN** main thread integration work is sliced across frames such that integration time does not exceed 4.0 ms per frame

### Requirement: TSL 4x4 Bayer Dithered Reveal
Streamed near and far meshes and instanced mesh slots MUST fade in over 200 to 300 ms using a TSL screen-space Bayer dither uniform uReveal from 0 to 1 that is reducedMotion safe.

#### Scenario: Smooth dithered fade-in
- **WHEN** a streamed asset becomes visible in the viewport
- **THEN** its material applies a TSL Bayer dither transition from 0 to 1 over 200 to 300 ms while respecting reducedMotion

### Requirement: Predictive Prefetch and Hysteresis LOD
The system SHALL prefetch assets when Floor Clearance reaches at least 75 percent or room exits are approached, utilizing a 6 m hysteresis band with promotion at <= 22 m and demotion at >= 28 m integrated with memoryBudget.ts.

#### Scenario: Hysteresis band stability
- **WHEN** camera distance crosses between 22 m and 28 m from a streamed asset
- **THEN** the asset tier does not flicker due to the 6 m hysteresis buffer and memoryBudget.ts tracks residency

### Requirement: Zero-Pop-In E2E Verification Gate
Automated E2E tests MUST assert under network throttling that snapshot never reports visible uncompiled assets and worst frame duration stays at or below 33 ms.

#### Scenario: E2E network throttling verification
- **WHEN** running Playwright tests under throttled network conditions
- **THEN** snapshot confirms zero visible uncompiled assets and peak frame time does not exceed 33 ms
