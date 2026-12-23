# owner-review-jumps Specification

## Purpose

Let reviewers jump directly to pending gameplay checks without reading or changing player data.

## Requirements

### Requirement: Jump to an open decision
The debug console SHALL offer a REVIEW tab with a named preset and one instruction per ready, undecided check.

#### Scenario: Start a check
- **WHEN** a reviewer follows a jump
- **THEN** the specified scene, seed, gear and level load in live play with an explicit review label and return to title

#### Scenario: Protect progress
- **WHEN** the reviewer starts and plays a preset
- **THEN** character, save and settings storage are neither read nor changed

#### Scenario: Respect debug access
- **WHEN** test mode is on or the debug console is unavailable
- **THEN** no review preset can start
