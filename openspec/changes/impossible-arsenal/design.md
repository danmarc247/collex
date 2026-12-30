## Decisions

- **Impossible and uncanny, never funny** (wording confirmed by the owner). Threatening, precise, wrong. No jokes, no faces, no cute shapes, no everyday tools, no medieval or steam-age forms.
- **Three steps.** Tiers 1 to 4: machines that work. Tier 5, Legendary: a machine with one thing that cannot be, such as a barrel that ends in the air and goes on elsewhere, a head held by nothing, a blade made of its own shadow. Tier 6, Artifact: the thing is barely a weapon any more, such as nested rings that fold through each other, a spine that grows its own rail, a hole in the shape of a gun, one object drawn from two contradicting angles.
- **Unique.** Two Legendary and two Artifact models for each of the five weapon classes. A named item always has the same model. Unnamed ones choose by item id, so it stays the same after loading.
- **Armour with restraint.** One Legendary and one Artifact set of add-on parts for head, chest and shoulders, gloves and boots, worn over the hero body. The hero stays recognisable and arms and legs move freely.
- **Movement.** Legendary: one slow moving part. Artifact: two or three, always from game time, still with Reduced motion.
- **Same handling.** Grip, muzzle, trail points and reach stay as in the class.
- **Loading.** A model is loaded when its item is equipped, dropped or looked at. Until then the class model stands in.
- **Colour.** Black, bone, dark metal and one light from the Zone palettes. The tier colour stays in label and beam.

## Limits

- Weapon: at most 5,000 triangles, one material, 1024 px, 1 MB. Armour: at most 5,000 triangles for the whole set of a tier, in one file with one material. The hero with weapon and armour stays within the limits in `GAME.md`.
