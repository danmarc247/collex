## Decisions
An occupied slot plays immediately. Empty slots ask for a class and name before creating the autosave. The loaded save decides where to resume. Never infer a fresh game from player level. When switching, bind the reload request to the selected slot identity. Discard stale requests. Refresh roster metadata on a return to the title. Keep in-game travel and tutorial controls separate.

## Risks
Test interrupted tutorials, slot reuse, switching from an old save, title keyboard access and short screens.
