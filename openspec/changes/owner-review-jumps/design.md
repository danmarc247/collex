## Context
Menu tabs cannot mutate the simulation.
## Goals / Non-Goals
Keep one catalog of ready, undecided checks. No editor or persistent profile.
## Decisions
Navigate to an allowlisted preset. Resolve once per document before loading storage. Use the normal renderer and live loop, with a persistent exit.
## Risks / Trade-offs
Full navigation costs startup time but gives each check fresh state. Exercise storage boundaries with spies.
