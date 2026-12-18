# GAME.md

Owner fills this in. Agents read it first and ask when a field is empty.

- Working title:
- One-sentence pitch:
- Genre and core loop (what the player does every 30 seconds):
- Camera: first person | third person | top-down | fixed
- Scope: one room | a few levels | open area
- Art direction: stylized low-poly | photoreal scanned (do not mix in one scene)
- Target devices: desktop browser | mobile browser | both
- Story and dialogue: no | yes
- Procedural levels: no | yes
- Multiplayer: no | yes
- Desktop build: no | yes
- Offline play: no | yes
- Languages: en
- First milestone (the smallest playable thing):

## Out of scope

-

## Quality bar

Numbers below are starting values. Change them here; skills and tests read them from this file.

### Design pillars

Three sentences every feature is tested against. A feature that serves none of them is cut.

1.
2.
3.

### Look (skill `look-and-lighting`)

- Tone mapping: NeutralToneMapping for stylized, AgXToneMapping for photoreal. Exposure 1.0. Output sRGB.
- Lighting: one sun with soft shadows, hemisphere or HDRI fill, fog colour matched to the sky.
- Post stack, in order: ambient occlusion (optional), bloom (subtle), colour grading LUT (optional), antialiasing.
- Palette (5 to 8 hex colours):
- Scale: 1 unit = 1 m. Player height 1.7 m. Field of view 50 to 60 degrees.
- Exposure guard on the reference shot: mean luminance 90 to 160 of 255, clipped pixels under 1 %, crushed pixels under 2 %.

### Performance (skill `performance-budgets`)

| Tier | Example device | Frame target | Resolution scale | Draw calls | Triangles | GPU memory |
|---|---|---|---|---|---|---|
| low | phone, old laptop with integrated graphics | 16.6 ms | 0.6 | 150 | 200k | 256 MB |
| mid | recent laptop with integrated graphics | 16.6 ms | 1.0 | 300 | 500k | 512 MB |
| high | desktop with a dedicated GPU | 8.3 ms | 1.0 or more | 600 | 1.5M | 1 GB |

- Simulation: all work for one step under 4 ms.
- Hitches: no frame over 33 ms during normal play.
- First playable frame: under 5 s on a 50 Mbit connection with an empty cache.
- Download: boot and first view under 5 MB, each further level under 25 MB.
- Real-GPU test machine (owner's):

### Feel (skill `game-feel`)

- Rendering interpolates between simulation steps.
- Input to visible response: at most 2 frames.
- Camera smoothing 0.1 to 0.2 s. Animation blends 0.15 to 0.25 s.
- Every player action answers on at least two channels (animation, sound, particles, camera, HUD).

### Content (skill `content-standards`)

| Class | Triangles | Materials | Texture | File |
|---|---|---|---|---|
| hero character | 15k | 2 | 1024 | 4 MB |
| other character | 8k | 2 | 1024 | 3 MB |
| prop | 3k | 1 | 1024 | 2 MB |
| kit piece | 2k | 1 | 1024 | 1 MB |

- Texel density: 256 px per metre for stylized, 512 for photoreal.
- Levels are built in: code and data | Blender scenes exported as glTF

### Audio (skill `game-audio`)

- Samples normalized to -18 LUFS integrated, true peak at most -1.5 dB. One limiter on the master output.

### Review (skill `review-loop`)

- Every PR that changes what the player sees or feels carries a clip and the fixed-camera gallery.
- The owner signs off on look and feel changes. Agents do not self-approve them.

### Hosting (skill `deploy-hosting`)

- Target: GitHub Pages | own server
- Public URL:

## Decisions log

Agents append one line per decision that changes how the game is built: date, decision, reason.
