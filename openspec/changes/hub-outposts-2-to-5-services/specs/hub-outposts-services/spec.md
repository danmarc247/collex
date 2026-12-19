# Spec Delta: Hub Outposts 02–05 Specialized Services & Terminals

## ADDED Requirements

### Requirement: Specialized Hub Vendor Stock Tiers
Outposts 02–05 (`hub_foundry`, `hub_gallery`, `hub_bleach`, `hub_collapse`) MUST feature specialized vendor kiosks supporting escalating stock tiers and unique inventory restocks.

#### Scenario: Vendor escalating stock tier progression
- **Given** player visits outpost vendor with tier 1 standing
- **When** player trades and completes hub supply tasks to raise standing
- **Then** vendor unlocks tier 2+ specialized stock inventories deterministically

### Requirement: Hub Crafting Benches
Outpost service zones MUST provide functional crafting benches supporting material conversion, gear upgrading, and socket assembly.

#### Scenario: Crafting bench recipe execution
- **Given** player accesses outpost crafting bench with required materials
- **When** player initiates gear upgrade or conversion recipe
- **Then** simulation consumes source items and outputs upgraded equipment deterministically

### Requirement: Telemetry Terminals
Outpost hubs MUST include operational telemetry terminals providing sector status diagnostics, hazard logs, and zone intel.

#### Scenario: Telemetry terminal sector status readout
- **Given** player interacts with outpost telemetry terminal
- **When** terminal queries simulation state across Outposts 02–05
- **Then** HUD displays live sector status, active hazard indicators, and intel logs
