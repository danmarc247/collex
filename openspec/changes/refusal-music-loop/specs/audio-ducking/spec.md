## MODIFIED Requirements

### Requirement: Suspend rules and sleeping engine
While paused (page hidden, or the Collapse before its prompt), the engine SHALL ignore update, handle and ui calls and the context SHALL be suspended; unlocking SHALL NOT resume a paused context. Before the first click or key press the context SHALL stay suspended and the engine SHALL ignore updates.

#### Scenario: Hidden tab
- **WHEN** the page becomes hidden
- **THEN** setPaused(true) suspends the context, calls to ui() do nothing, and play pauses unless in test mode

#### Scenario: Before unlock
- **WHEN** the page has loaded but nobody has clicked
- **THEN** the context is suspended and update() does nothing

#### Scenario: Prompt after the Collapse
- **WHEN** the `[START NEW TAKE]` prompt appears while the page is visible
- **THEN** the context resumes once with effects and ambience at zero and master unchanged
