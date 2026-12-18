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
  T[Title] --> H[Hub: Lobby]
  H -->|Merchant, Gaffer, Supervisor, Vending, Scrap| H
  H -->|exit door| S[Sector: foundry, then later sectors]
  S -->|clear and exit| H
  S -->|empty exit, Friction +15| H
  H -->|Stacks door| K[Stacks depth 1, 2, 3 ...]
  K -->|exit down| K
  K -->|return| H
```

Every hub arrival restocks the three vendors. Restock level is round(1 + 0.75 x sectors cleared + 1.2 x best depth).

## The endless Stacks loop

```mermaid
flowchart LR
  D1[Depth n: seed scene:depth:sectorsCleared] --> E1[Enemy level and counts rise]
  E1 --> L1[Loot item level rises]
  L1 --> G1[Better gear]
  G1 --> D2[Depth n+1]
  D2 --> D1
```

Enemy level rises with depth, counts rise with depth and Friction raises the elite share (Friction / 400). Calibration (6 percent per level on base stats) keeps found gear current.

## Death and respawn

```mermaid
stateDiagram-v2
  [*] --> Alive
  Alive --> Dead: health 0
  Dead --> Hub: respawn
  Hub --> Alive: restock, 20 percent of Scrip lost (floored)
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
  FR -->|tier 6 weight 0.06 x F| P[Paradox items]
  FR -->|elite chance F/400| EL[More elites]
  FR -->|Redaction chance F/100 x 25 percent| R[Redaction drops]
  FR -->|never decays| FR
```

Compliance is the reward loop: kill fast, get loot, get stronger. Friction is the cost loop: it grows when the player stalls, skips a clear or leaves a camera post alone. It raises danger and the rarest drops. No in-game action spends or lowers Friction.

## Frame order

```mermaid
flowchart TD
  I[Input to actions] --> Acc[Accumulate time, clamp 0.1 s, at most 6 steps]
  Acc --> St[step: commands, player, flow, enemies, projectiles, hits, explosions, corpses, pickups, stims, decoys, rating, near, interact]
  St --> Sync[Render sync and interpolation]
  Sync --> Cam[Camera follow, lead, shake]
  Cam --> R[pipeline.render]
  R --> H[HUD store copy]
```

## Decisions

- Documentation first. The rulebook states the code's numbers, so a later code change must change a spec in the same PR.
- Where code and spec disagree the code wins in this change, and the difference is listed below.
- Conditional affixes, Strip Paint, Re-Socket and Second Take are now implemented and tested.

## Risks

- Numbers drift when tuning files change. Mitigation: tasks require a test per scenario that reads the tuning table.
- The Understudy boss is built as an elite, which changes its health and damage a lot. If that is not intended, the enemies and progression specs change.

## Open numbers

These have no value in code. The specs describe the rule in words.

1. Hit-stop triggers and durations.
2. Shake amount per event and the reduced-motion factor (the rule is zero shake).
3. Mapping from Friction (and story progress) to interface decay. The HUD sets decay 0 today.
4. Compliance presentation bands (louder audio, loot beams, telescreen praise).
5. Friction decay or spend rule.
6. (resolved) Gating of conditional affixes.
7. Use of the boss tier multiplier (no boss flag in the drop roll).
8. Whether the foundry boss is an elite.
9. (resolved) Effect of the Second Take cue core.
10. Unique mechanics of the Prop-Tool.
11. Trigger for the `fellFor` counter.
12. Save timing.
13. Orbit-drag pixels-to-angle sensitivity.
14. Pitch binding.
15. Weapon swap during an attack.
16. Extra Friction sources (sparing targets, standing still during a boss speech, breaking quest props).
17. The frame clamp of 0.1 s (a scaffold value).

## Where specs and code disagree

| Topic | Earlier spec or brief | Code | This change follows |
|---|---|---|---|
| Field of view | `GAME.md`: 50 to 60 degrees | 46 degrees | code, flagged |
| Click-to-move arrival | alpha: within 0.5 m | 0.3 m | code |
| Conditional affixes | alpha: conditional | gated per hit or step (`sim.p.cond`; the HUD sheet still shows them summed) | resolved, code now follows the spec |
| Boss tier multiplier | tier table | `TIER_BOSS_MULT` exists, `rollDrops` has no boss flag | inert, listed |
| Foundry boss | brief: boss | generated with elite true (x2.6 health, x1.4 damage; 4514 health, 52.1 damage at level 3) | code, to confirm |
| Boss attack order | code comment lists sweep first | cycle starts with the slam | actual behaviour |
| Respawn cost | alpha: silent | 20 percent of Scrip lost, floored | code |
| Restock | alpha: after death | every hub arrival restocks all three vendors | code |
| Calibration order | brief: base, affixes, calibration | calibration applies to base, armour and retention before affixes | code |
| Static Debt relic | relic effect | label only (batons always build Static Debt) | code |
| Prop-Tool | unique | uses baton stats | code |
| Friction decay | brief: story decay | Friction never decays | code |
| Compliance thresholds | brief: audio, beams, praise | only loot chance in code | code |
| Stations | bible: Strip Paint, Re-Socket | implemented at the Prop Table (tape cost); Re-Socket rerolls both socketed gems | resolved |
| Second Take cue core | cue: stand-in returns | implemented: one stand-in per slain non-elite trash enemy (`Enemy.standIn`), view draws it translucent | resolved, view work pending |
