## MODIFIED Requirements

### Requirement: Deploying from the atlas
The atlas SHALL dispatch live gate commands without a page reload. Only the developer override SHALL use URL deployment and preserve unrelated query parameters.

#### Scenario: Deploy
- **WHEN** a character selects an open Tenement Zone from Outpost-04
- **THEN** the atlas sends the Sector I deployment command and the address stays unchanged

#### Scenario: Other parameters
- **WHEN** a developer activates a Zone with `?dev=1&forceWebGL=1`
- **THEN** the destination preserves the renderer override
