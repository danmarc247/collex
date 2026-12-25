## ADDED Requirements

### Requirement: Progressive onboarding disclosure
The HUD and Outpost-04 interactions SHALL introduce systems gradually across four stages (`0` prologue, `1` first Outpost-04 arrival before Zone 1 clear, `2` after Zone 1 clear, `3` full systems / `?test=1` / Debug / veteran saves). During Stage 0 the HUD SHALL hide unused currencies, empty skill slots, compliance/friction bars, and bulk-junk inventory tools, and limit keybind hints to core movement/attack/dodge/inventory controls. During Stage 1, first-arrival intro conversations with Vesper Kroll and Pell Hargreave SHALL advance guidance without auto-opening the Bounty Board or Merchant modal, non-guided Outpost-04 station nameplates SHALL defer to proximity/hover during `shiftIntro`, and manually opening the Merchant panel SHALL hide empty Sell sections and present a compact starter view.

#### Scenario: Prologue hides late-game HUD chrome
- **WHEN** a new character starts at Stage 0 in the prologue corridor
- **THEN** currencies, compliance/friction meter, and bulk-junk toolbar are hidden and only core controls are hinted

#### Scenario: First Outpost-04 vendor and supervisor talks do not hijack with modals
- **WHEN** a Stage 1 character completes Kroll's first briefing or Pell's arrival greeting during `shiftIntro`
- **THEN** no Bounty Board or Merchant modal auto-opens, and guidance advances cleanly to the next contact
