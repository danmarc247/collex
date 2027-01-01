# Design

## Which tool for what

| Need | Tools | Not used |
|---|---|---|
| Still pictures | Ming Image 0.2 (MIT) through ComfyUI, then graded to the Zone palette | FLUX.3 Klein: its licence limits commercial use of the output, which does not fit the AGPL |
| Films | MiniMax H3 and LTX-2.5 through ComfyUI, compared on the same still; Processing for exact loops | |
| Patterns | Processing, Pure Data (signals drawn as pictures), NodeBox, signed distance fields, Structure Synth, Material Maker | Blender: paused by the owner |
| Effect sounds | Csound, ChucK, Pure Data, SuperCollider, rendered offline | ZzFX stays for quiet, frequent interface ticks |

MiniMax H3: the public licence leaves out the EU, the UK, the USA and South Korea. The owner applied through the form MiniMax offers for these regions and got the approval by email (stated on 30 Dec 2026). There is no licence file or key, and the email stays with the owner.

LTX-2.5 claims no rights in its output. It asks that marks and provenance data stay in place and that generated content is labelled. So `assets-src/SOURCES.md` marks each film as made with an image model, the files keep such a note in their metadata, and the credits say it.

## Look

Pictures follow MOOD.md: precise machines, ribs, ink line, abstract. No faces, no readable text, no logos, no likeness of a real person, no other game. The raw result is never shipped: it is cropped, reduced to the two hues of the Zone and given the grain and line of the game. One picture per place that people remember, not one style over all Zones.

## Sound

Layers of one hit: attack, body, tail. Each is a render of its own, so that the mix can vary. Four variants per frequent sound, chosen by the seeded audio picker, with a pitch spread of a few per cent. Mono for sounds in space. Opus in WebM or OGG, whichever all target browsers decode.

Sizes: at most 60 KB per effect, 1.5 MB per Zone, 300 KB before the title. A missing or undecoded file falls back to the generated sound, so nothing waits for a download.

Three checks:
1. **Measured:** peak, loudness against the GAME.md target, no DC offset, no click at start or end, length, energy per band.
2. **Compared:** old and new side by side as spectrogram and level curve; the new one must be clearer in its own band, not only louder.
3. **In the mix:** a recorded fight with 30 enemies: warnings stay audible over hits, the limiter works less than 3 dB, no voice is cut off audibly.

Agents cannot listen. The owner's ear decides, so the review place plays old and new in turn.

## Risks

- Sameness from image models: reject anything that looks like stock, keep the prompt short on style words and long on structure.
- Download size: budgets above, checked by a test.
- One graphics card for generation and screenshots: one job at a time behind the shared lock.
