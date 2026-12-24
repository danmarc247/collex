## Context

`first-playable-alpha` states what the alpha does at the level of requirements. This change adds the numbers, worked examples and diagrams behind those requirements, taken from the tuning files in `src/sim`, `src/game` and `src/engine`. It changes no code. Where code and an earlier spec disagree, this change follows the code and lists the difference below.

## The minute-to-minute loop

```mermaid
flowchart LR
  A[Move and read the room] --> B[Wake a pack or pass it]
  B --> C[Fight: attack, dodge, stim]
  C --> D[Kill: Compliance rises]
  D --> E[Loot drops and is picked up]
  E --> F[Compare and equip, or scrap]
  F --> A
  C -->|health 0| X[Death]
```

One minute of play is about 3 to 5 pack fights. A pack wakes together within 9 m with line of sight. Each kill adds Compliance and may drop an item whose chance grows with Compliance.

## The session loop

```mermaid
flowchart TD
  T[Title] --> H[Hub: Outpost-04]
  H -->|Supply, Optics Lab, Telemetry Archive, Fabricator, Calibration Bench, Reforge Terminal| H
  H -->|exit door| S[Sector: foundry, then later sectors]
  S -->|clear and exit| H
  S -->|empty exit, Friction +15| H
```

Every hub arrival restocks the three vendors. Restock level is round(1 + 0.75 x sectors cleared).

## Death and respawn

```mermaid
stateDiagram-v2
  [*] --> Alive
  Alive --> Dead: health 0, from Unit Level 20 on 10 percent of Scrip lost (floored)
  Dead --> Hub: respawn
  Hub --> Alive: restock
  Alive --> Alive: Compliance and Friction persist
```

Compliance and Friction persist through death. Deaths count toward restock lean (armour at 93 percent) and the calibration allowance min(deaths, 5).

## Compliance and Friction feedback loops

```mermaid
flowchart TD
  K[Kills in a streak] -->|1 + streak/3 each| C[Compliance 0 to 100]
  C -->|item chance x (1 + C/200)| L[More loot]
  C -->|decays 1 per 300 steps idle| C
  F[Camera post +8, stillness +6 per 480 steps, empty exit +15] --> FR[Friction 0 to 100]
  FR -->|tier 6 weight 0.015 x F| P[Paradox items]
  FR -->|elite chance F/400| EL[More elites]
  FR -->|Cipher Key chance F/100 x 25 percent| R[Cipher Key drops]
  FR -->|never decays| FR
```

Compliance is the reward loop: kill fast, get loot, get stronger. Friction is the cost loop: it grows when the player stalls, skips a clear or leaves a camera post alone. It raises danger and the rarest drops. No in-game action spends or lowers Friction.

## Frame order

```mermaid
flowchart TD
  I[Input to actions] --> Acc[Accumulate time, clamp 0.1 s, at most 3 steps]
  Acc --> St[step: commands, player, flow, enemies, projectiles, hits, explosions, corpses, pickups, stims, decoys, rating, near, interact]
  St --> Sync[Render sync and interpolation]
  Sync --> Cam[Camera follow, lead, shake]
  Cam --> R[pipeline.render]
  R --> H[HUD store copy]
```

## Decisions

- Documentation first. The rulebook states the code's numbers, so a later code change must change a spec in the same PR.
- Where code and spec disagree the code wins in this change, and the difference is listed below.

## Risks

- Numbers drift when tuning files change. Mitigation: tasks require a test per scenario that reads the tuning table.

## Settled numbers (24 December 2026)

Every rule below was open. Each now says what the game does. A different value is a change of its own.

1. Hit-stop: 2 steps for a heavy hit, a hurt player or a static detonation, 3 for an elite's death or an explosion, 4 for the death of a boss or the player, else none.
2. Shake per event: the table in `camera-controls`. Reduced motion adds none.
3. Interface decay: 0.6 x Friction / 100 + 0.4 x story progress, at most 1.
4. Compliance has no presentation bands. It raises the item chance, and the HUD and the sound mix read its value.
5. Friction never decays and cannot be spent.
6. Conditional affixes are gated (task 4.2).
7. Boss drops go through `bossItems.ts`; the boss tier multiplier is gone (task 6.2).
8. The generator places the foundry's own boss as an elite. The bosses a campaign Zone summons are not elites.
9. Afterimage: an ordinary enemy slain comes back as a decoy for 60 steps and bursts into paint of 1.6 m, once every 240 steps.
10. The Rigged Floodlight class swings like a baton. A mechanic of its own (a strobe cone) stays in Collex-gad.3.3.
11. `fellFor` rises by one with each death and with each rigged offer taken (`zone-points-of-interest`), and is shown as logged anomalies.
12. Saves: every 12 seconds of play, when the page is hidden and when it is left.
13. Orbit drag: 0.006 rad per pixel.
14. Pitch has limits of 36 and 78 degrees and no key, button or stick.
15. A swing keeps the weapon it began with, so equipping never changes a hit that is already on its way (`src/sim/systems/swingWeapon.ts`).
16. Friction has four sources: camera posts, stillness before an awake pack, leaving a sector without a kill, and a rigged offer taken (`zone-points-of-interest`). Sparing targets, standing still during a boss speech and breaking quest props were ideas and are not planned.
17. The frame clamp is 0.1 s and at most 3 steps per frame.
18. Stripping paint is dropped as a station. Taking modules out of a frame is offered at Outpost III.

## Names

The specs use the names the player sees: Proxy Frame, Optics Lab, Telemetry Archive, Fabricator, Calibration Bench, Reforge Terminal, Alloy & Bolts, Cipher Keys, Rigged Floodlight. The ids in code (`standin`, `gaffer`, `supervisor`, `vending`, `proptable`, `dubbing`, `tape`, `redactions`, `proptool`) stay, because saves hold them.

## The endless Stacks

The owner dropped them on 23 December 2026 (`remove-endless-stacks`). Their level table, depth scaling, best depth and share of the shop level are removed here.

## Where earlier texts and code disagreed

| Topic | Earlier spec or brief | Code, followed here |
|---|---|---|
| Click-to-move arrival | alpha: within 0.5 m | 0.3 m |
| Boss attack order | code comment lists sweep first | cycle starts with the slam |
| Respawn cost | alpha: silent | nothing below Unit Level 20, then 10 percent of Scrip, floored; no XP (Collex-vq9n) |
| Restock | alpha: after death | every hub arrival restocks all three vendors |
| Calibration order | brief: base, affixes, calibration | calibration applies to base, armour and retention before affixes |
| Static Debt relic | relic effect | 8 extra debt per enemy hit, with any weapon (`boss-signature-relics`) |
