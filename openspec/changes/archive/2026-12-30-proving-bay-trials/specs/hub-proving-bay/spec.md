## MODIFIED Requirements

### Requirement: Zero Resource Penalty and Energy Restoration
Testing in the Proving Bay SHALL never consume stimpacks, never trigger death or scrip loss, and SHALL restore energy rapidly when stepping out of the bay.

#### Scenario: Prevent stimpack consumption and death
- **WHEN** player HP drops to zero while inside the Proving Bay zone
- **THEN** death and scrip loss are prevented, HP is instantly restored to full, and player is safely reset to the bay entrance.

#### Scenario: A death with another cause during a trial
- **WHEN** player HP drops to zero from anything but a trial strike while a chassis trial runs, inside the bay or during the short time outside it
- **THEN** the trial ends, the health and energy from before the trial return, no death or scrip loss is recorded, and the player stands at the bay entrance
