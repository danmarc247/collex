## MODIFIED Requirements

### Requirement: One wall per hub
A hub SHALL get one camera-facing (`north` or `west`) wall, preferring `north` closest to `level.start`, never `south` or `east`. If no straight interior wall qualifies, the view SHALL use a qualifying northern outer perimeter wall run (`minRun`, `clearBehind`, and `1.0 m` floor clearance). Equal rooms follow level order for determinism.

#### Scenario: Hub
- **WHEN** each of the hubs hub_foundry, hub_gallery and projection_sanctuary is built
- **THEN** it has exactly one light wall, 11.7 m tall, facing the resting camera from a north or west side

#### Scenario: All five hubs face the resting camera
- **WHEN** all five hubs (`projection_sanctuary`, `hub_foundry`, `hub_gallery`, `hub_bleach`, `hub_collapse`) are built
- **THEN** each hub has exactly one light wall on its `north` side facing into the room with no floor cell within 1.0 m behind the rim
