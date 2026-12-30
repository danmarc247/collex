# Design

- `src/shared/zoneWeather.data.ts` is the only table. The view and the audio engine both read it, so they cannot disagree.
- Sparks and discharges sit at the broken pipes the level already has (`serviceSites`). The simulation does not know them.
- Position is a function of seed and time, as with rain: one draw call each, no state.
- Discharges take turns, one slot of 0.8 s and one place at a time. The number of broken places therefore never raises the number of flashes.
- Both use `lightTime`, which is 0 with reduced motion or *Reduce flashing*, and are then hidden.
- White Zones get nothing: they stay almost empty (owner, answer 9a), and light added to white cannot be seen.
- Colour is the lamp hue of the Zone palette.
