# Design

The owner's references lead. The lead session settled these points; the owner can reopen any of them.

## Method

The owner named the taste skill (github.com/Leonxlnx/taste-skill, MIT, commit 033b4aa). It is made for web pages, so it applies directly to menus and panels, and its method to the rest: fix the biggest flaw first, take colour from material and light, avoid preset neon, look at a quarter of the size and at full size, compare the weakest view with the reference and fix that. The skill asks to respect an existing identity. Where it conflicts with `MOOD.md` or `DESIGN.md` (serif title, uppercase telemetry labels), those win. It is not installed: its frontmatter registers a hook. No file of it is copied into the repository.

## Minor figures

- Keep the shared skeleton, its clips and all attack timings. Change its proportions once, at the template: longer legs, forearms and neck, smaller head, narrower shoulders, about 7.5 heads tall. The total height of each kind stays, so hit boxes, labels and cameras stay right. The table lives in one file that the game and `scripts/forge-figures.mjs` both read.
- Ground speeds of the walk clips are measured again after the change. The foot sliding limits stay.
- A kit carries colour, roughness, metal and light per vertex, as the field props do (`aPbr`, `aEmissive`). One material draws every kit, so a body stays one draw call.
- Bodies are built in Blender with the boss recipe (`workshop.py`: `tailor`, `panel`, `hose`, `beam`, `effigy`). Sector I and the finale get their own; the 15 kits are rebuilt on the new proportions.
- One accent light per figure, small. Most of the body is graphite, aged nickel, ceramic, cloth or oxide.
- Bodies are asymmetric and readable from above in black alone.
- References: stand-in 13, 45, 72; runner 73, 41; enforcer 69, 68, 70; heretic 67; drones 26, 43; Sector III 41, 46; Sector IV 74, 42; Sector V 44, 75, 76; Outpost people 15, 16, 01.

### Findings from Sector I

- The proportions are a table of bone places, `src/game/view/actors/leanProportions.json`. `leanRig.ts` moves the clips onto it once at load: hip height, stride, and a leg solver that plants the boot. The clips themselves stay as they are.
- Old kits keep the short skeleton until they are rebuilt (`STOCK_KITS` in `kits/table.ts`). Kits of both kinds are drawn by the same batch class. The hounds run on all fours with clips for the short skeleton and may stay.
- The registered height of each kind did not change. The old figures filled only about 72 % of it, the lean bodies fill all of it, so they look taller than before although labels, hit boxes and timings are the same.
- Ground speeds on the lean skeleton at 1.7 m: Walking_A 1.13 m/s, Running_B 2.35, Running_A 3.9. At chase speed the planted foot slides 0.013 to 0.023 m, limit 0.045 to 0.062. A slow stroll with Walking_A still slides about 0.076 m; the old kits slid 0.13 to 0.14.
- 3,500 triangles per body: a fight with 50 more enemies and a boss in Sector I peaks at 408,000 triangles on mid (limit 500,000) and 126,000 on low (limit 200,000). 60 bodies alone are 431,000 on mid with all shadows, so the reserve is small: later Sectors must not go above 3,500.
- Look: layered plates over cloth and rubber, cold matte paints, worn surfaces, one hot lens in a Zone hue that stands proud of the face, a cool rim from above. High collars make the head sit low; the head bone stays, because the clips and the 0.16 limit depend on it. Rules in `scripts/blender/README.md`.
- Measured on a software renderer, 60 bodies: low 27 to 29 ms (plain chassis 31, old kits 30), mid 52 ms (plain chassis 45, old kits 40). No measurement on a graphics card yet.

## Floor paint

- Coverage and sharp shape are separate. The layer stores what was thrown where; the floor shader draws the edge, so an edge stays sharp when the camera is near.
- Pigment is darker and thicker at the rim, thin and scraped inside, wet when new and matt when old. It follows the grain of the floor. Reference 08.
- Upload stays bounded per frame. Paint colours, the paint simulation and the decay setting do not change.

## Surface harmony

- Each Zone has one short material palette: base, second, metal, accent, light. Props, fixtures, landmarks and rubble take from it. White Zones get chalk, vellum, pale stone, nickel and ink lines, with no rust, brown wood or orange unless it is a warning.
- Neon is a light source with a body: a dark housing, a bright core that is not pure white over its whole area, and a spill on the wall and floor in the same colour. At most two neon hues in view per Zone.
- Loot rarity, attack warnings and hazards keep their fixed colours and stay the most saturated things on screen.

## Menus

- One motion language: 120 to 280 ms, exponential ease out, small distances. The object that changed moves, nothing else.
- Reduced motion goes straight to the result. No movement delays an input.

## Edge pass (owner, 30 December 2026)

"Not too whimsical and goofy, more edgy and amazing." The first bodies of Sectors II to V told their Zone theme as a costume: hats, a tailcoat, a hoop, a compass on legs. A costume is comic. The bodies keep their role, height and timing and lose every prop outline. Heads become wedges and split plates with one narrow slit, shoulders grow to 2.4 head widths, two thirds of a body is near black, and the theme stays in the material and in one abstract shape. The stance follows: weight low, chest forward, hands ready.

## Textures of figures (owner, 30 December 2026)

"You need to vastly improve the textures of the models, too." One colour per piece and one shared scratch print leave the facets flat.
- **Per body, baked in Blender:** an unwrapped body with a tangent normal map (bevelled edges, seams, rivets, engraved lines, cracks, tendons, taken from a detailed version) and a mask map (occlusion, edge wear, dirt, a free channel). 1024 px, compressed, in the time and size budgets of GAME.md.
- **Shared by all bodies:** one library of tiling materials as a texture array (black forged steel, brushed nickel, chipped paint, cracked ceramic, bone, rubber and cable, burnt cloth, oxide), chosen per piece. It gives the grain that a baked map is too coarse for.
- One material still draws every body, and a body kind stays one draw call. The crowd version samples the masks of the full body.
- Ink line and hatching stay on top. Textures carry the material, ink carries the drawing.
- The exporter does all of it, so a changed body only needs a new export.

## Motion (owner, 30 December 2026)

"Animate the meshes like ace." Layers over the existing clips, each a small module: stance and locomotion per role, anticipation and follow-through of strikes, directional reactions, deaths and entrances, and secondary motion of spines, cables, cloth strips and claws. The simulation and its timings stay as they are.
