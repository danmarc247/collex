## Why

`index.html` loads Bodoni Moda, Inter and IBM Plex Mono from Google's servers. Every visit then tells another company the player's address, the game looks different when that server is blocked or slow, and only Noto Sans is served with the game.

## What Changes

Serve all four families with the game from the Fontsource packages, under the same names and weights. Remove the links to Google.

## Capabilities

### New Capabilities
- `own-fonts` covers where fonts come from and which faces exist.

### Modified Capabilities
None.

## Impact

Collex-umqq. Three new packages under OFL-1.1: `@fontsource-variable/bodoni-moda`, `@fontsource/inter`, `@fontsource/ibm-plex-mono`. No change to sizes, weights or layout.
