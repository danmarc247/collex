# boot-and-loader Specification

## MODIFIED Requirements

### Requirement: Loader progress stages
The first script SHALL show the framed countdown from 004 to 001. The original dial SHALL then show the remaining progress before the title. Text uses randomized fictional machine operations. Travel uses only the radial loader. The circle SHALL stay calm until the stored settings are read.

#### Scenario: Calm loader
- **WHEN** the stored settings hold *Reduce flashing*
- **THEN** the loader never draws a glitch

#### Scenario: Monotonic
- **WHEN** a step is named again after a later one has begun
- **THEN** the number does not go back

#### Scenario: Start state
- **WHEN** the page is opened
- **THEN** the framed countdown is there before the game script has been read

## REMOVED Requirements

### Requirement: Loader duration and dismissal
**Reason**: The circle runs to 100 and opens; there is no minimum time and no fade.
**Migration**: See *Loader dismissal*.

## ADDED Requirements

### Requirement: Loader dismissal
When everything is ready the number SHALL run to 100, the circle SHALL open onto the title, the intro-active body class SHALL go and intro-reveal SHALL come. A failsafe SHALL do the same after 1.6 seconds when the circle does not answer.

#### Scenario: Circle does not answer
- **WHEN** finish is called and the painter of the circle has died
- **THEN** the title is shown within 1.6 seconds and the element is removed
