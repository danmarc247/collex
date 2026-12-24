## MODIFIED Requirements

### Requirement: One crash path
Any uncaught error or unhandled rejection or lost graphics device SHALL set the hook `error` to the message once, and show the crash overlay with a reload button.

#### Scenario: Crash recorded
- **WHEN** the renderer reports a lost device
- **THEN** `error` holds `Error: device lost: <message>` and the overlay is shown

#### Scenario: First error stays
- **WHEN** a second error follows the first
- **THEN** `error` still holds the first message
