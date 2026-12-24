# hub-bounty-intel Specification

## Purpose

Give the player a readable dispatch board for shift bounties, rewards and the threats awaiting them in Sector I.

## Requirements

### Requirement: Deterministic Shift Bounties
The simulation MUST compute deterministic shift bounties seeded by run count via `src/sim/systems/hubBounties.ts`, providing scrip and guaranteed Tier-appropriate gear payouts persisted in save state.

#### Scenario: Bounties generated on shift start
- **WHEN** a new shift starts with run count seed `42`
- **THEN** exactly 3 shift bounties are generated with valid objectives and scrip rewards

#### Scenario: Bounty completion awards payout
- **WHEN** a bounty objective is fulfilled during simulation steps
- **THEN** the status updates to completed and payout is credited to save state

### Requirement: Sector 01 Threat Dossier
The HUD overlay MUST display active Rare enemy affixes detected in Sector 01, the Capstone Boss tactical silhouette and phase warnings, and the highest rarity tier unlocked at the current character level. The Capstone Boss MUST read as defeated only when the boss of the Cyanotype Vault is down. Bounty texts MUST name what is counted: floors, enemies, crates or Scrip in the Zones of Sector 01.

#### Scenario: Dossier displays active rare affixes
- **WHEN** the Threat Dossier panel is opened in Outpost-04
- **THEN** active Sector 01 Rare enemy affixes are rendered correctly

#### Scenario: Dossier shows capstone boss warning
- **WHEN** viewing the boss intelligence tab
- **THEN** tactical silhouette and phase warnings for the Capstone Boss are displayed

### Requirement: Sector 01 checkpoint selection
The wing checkpoint and selection of an existing save MUST survive a save round trip; no play changes them. Sector 01 travel starts at the Outpost-04 gate. The bounty board MUST NOT offer a duplicate deployment selector.

#### Scenario: Wing 2 checkpoint persists without a second travel control
- **WHEN** a save with the Wing 2 checkpoint is loaded and saved again
- **THEN** it still holds the Wing 2 checkpoint, and the bounty board shows no Wing 2 launch button

#### Scenario: Default deployment to Wing 1
- **WHEN** no checkpoints are unlocked beyond Wing 1
- **THEN** the saved selection defaults to Wing 1, Wing 2 is locked and the board shows no launch button

### Requirement: Accessible Overlay Management
The Hub Bounties overlay panel MUST be managed by `overlayMachine`, ensuring a typography floor of at least 12px, Escape key and backdrop closing, and GSAP reveal animations.

#### Scenario: Overlay opens with GSAP animation
- **WHEN** the terminal interaction trigger fires
- **THEN** the overlay animates in via GSAP and typography meets the 12px floor

#### Scenario: Overlay closes on Escape
- **WHEN** the Escape key is pressed while the overlay is open
- **THEN** the overlay closes cleanly and returns focus
