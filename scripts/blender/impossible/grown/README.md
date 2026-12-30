# Grown and poured shapes

Our own source files for shapes no box can make. The result is too large for the repository. `Kit.cast` reads it from
`~/.cache/collex/impossible/grown/`, cuts it down and bakes it into the weapon.

In the AILAB asset toolchain (`ailab-kb search asset toolchain`), about 30 seconds each:

| Source            | Command                                                           | Copy                       | To               |
| ----------------- | ----------------------------------------------------------------- | -------------------------- | ---------------- |
| `arch_spine.rhai` | `python3 -B ailab.py make pearl OUT --input arch_spine.rhai`      | `OUT/fidget/solid.stl`     | `arch_spine.stl` |
| `rim_long.json`   | `python3 -B ailab.py make quicksilver OUT --input rim_long.json`  | `OUT/splashsurf/fluid.obj` | `rim_long.obj`   |
| `rim_round.json`  | `python3 -B ailab.py make quicksilver OUT --input rim_round.json` | `OUT/splashsurf/fluid.obj` | `rim_round.obj`  |

Use full paths for `OUT` and the source. Never write into the toolchain folder.
