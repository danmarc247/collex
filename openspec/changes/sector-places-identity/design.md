## Decisions

- **Painted atlas, one material.** Each landmark carries its mural in its own 1024 px atlas, so it stays one draw call and needs no second texture. Budget class `prop`: at most 3000 triangles.
- **Second landmark, not a replacement.** In zones the new model is the second landmark; the seed picks one, so two runs of a zone differ. Outposts have one seed, so there it is the first.
- **Ambience by place on top of room type.** Room types (street, foundry, vault) keep their layers. A place scales them, removes some by tag and adds two of its own. Layers that react to the run (combat, compliance, friction) are never reduced.
- **Outpost by depth.** A hub finds its place from its depth, so the engine needs no change in the hub code. The spatial soundscape of Outpost-04 follows its floor plan and plays only there.
