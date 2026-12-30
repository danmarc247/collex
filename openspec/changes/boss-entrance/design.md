## Decisions

- **Halt outside the simulation.** The main loop runs no steps while the entrance plays, so replays and damage stay the same. Only the picture has its own clock.
- **Start.** The first time in a Zone visit that the boss is awake and within sight of the player. Several bosses at once share one entrance, the strongest first.
- **Course.** 0 to 0.7 s: interface fades, camera moves in. 0.7 to 3.2 s: the boss takes one pose from its own clips, its sound plays, the name stands large. 3.2 to 4 s: camera goes back, interface returns, then the first step runs.
- **Name.** The existing boss name in the large world lettering of the game with one short line below. HTML over the picture, so it stays sharp.
- **Camera.** Uses the existing focus override with a low, close view chosen so that no wall stands between camera and boss.
- **Sound.** One per boss, 2 to 3 seconds, made with the AILAB sound tools from material that fits its body. No music. Ambience and combat sounds duck.
- **Skip.** Any attack, move, dodge or confirm input after 0.4 s. The input that skips does nothing else.
- **Calm settings.** With Reduced motion the camera cuts instead of moving. With Reduce flashing the name does not flicker.
- **Bots and test mode** run without the halt unless a review asks for it.

## Risks

- A hitch on the first zoom: the close view and the sound are loaded with the Zone.
- Held keys: input state is read again after the entrance, so the hero does not run off.
