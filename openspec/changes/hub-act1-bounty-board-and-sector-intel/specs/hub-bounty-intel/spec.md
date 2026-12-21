# hub-bounty-intel Specification

## ADDED Requirements

### Requirement: Deterministic Shift Bounties
The simulation MUST compute deterministic shift bounties seeded by run count via `src/sim/systems/hubBounties.ts`, providing scrip and guaranteed Tier-appropriate gear payouts persisted in save state.

#### Scenario: Bounties generated on shift start
- **WHEN** a new shift starts with run count seed `42`
- **THEN** exactly 3 shift bounties are generated with valid objectives and scrip rewards

#### Scenario: Bounty completion awards payout
- **WHEN** a bounty objective is fulfilled during simulation steps
- **THEN** the status updates to completed and payout is credited to save state

### Requirement: Sector 01 Threat Dossier
The HUD overlay MUST display active Rare enemy affixes detected in Sector 01, the Capstone Boss tactical silhouette and phase warnings, and the highest rarity tier unlocked at the current character level.

#### Scenario: Dossier displays active rare affixes
- **WHEN** the Threat Dossier panel is opened in Outpost-04
- **THEN** active Sector 01 Rare enemy affixes are rendered correctly

#### Scenario: Dossier shows capstone boss warning
- **WHEN** viewing the boss intelligence tab
- **THEN** tactical silhouette and phase warnings for the Capstone Boss are displayed

### Requirement: Direct Wing Deployment Selector
Once a Sector 01 wing checkpoint is reached, the deployment interface MUST allow deploying from Outpost-04 Gate directly to Wing 1 or the latest unlocked checkpoint.

#### Scenario: Checkpoint deployment option unlocked
- **WHEN** Wing 2 checkpoint is reached and saved
- **THEN** the deployment selector enables launching directly into Wing 2

#### Scenario: Default deployment to Wing 1
- **WHEN** no checkpoints are unlocked beyond Wing 1
- **THEN** deployment defaults to Wing 1 checkpoint

### Requirement: Accessible Overlay Management
The Hub Bounties overlay panel MUST be managed by `overlayMachine`, ensuring a typography floor of at least 12px, Escape key and backdrop closing, and GSAP reveal animations.

#### Scenario: Overlay opens with GSAP animation
- **WHEN** the terminal interaction trigger fires
- **THEN** the overlay animates in via GSAP and typography meets the 12px floor

#### Scenario: Overlay closes on Escape
- **WHEN** the Escape key is pressed while the overlay is open
- **THEN** the overlay closes cleanly and returns focus
