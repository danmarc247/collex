# Tasks: UI polish pass

- [x] 1.1 Capture and rank the baseline of every reachable UI surface
- [x] 1.2 Add failing layout tests for each scenario in `specs/hud-widgets/spec.md`
- [x] 2.1 Shared rules: small buttons, focus outline, greeting padding, native controls
- [x] 2.2 Action dock: keep it as on main (owner decision) and check that shared rules do not change it
- [x] 2.3 Status chips: relevant chips only, quiet idle passives
- [x] 2.4 Top centre: place, clearance, boss and prologue column
- [x] 2.5 Station panels, subtitles and minimap column
- [x] 2.6 Title and roster
- [x] 2.7 Inventory, settings, pause, gate, world atlas and skill loadout
- [x] 3.1 Capture the same states again and compare
- [x] 3.2 Run the verification steps and record the results: CI on 6f122bf passed typecheck, lint, architecture, unit, build, spec and browser tests; the full e2e run by takeover-lead on e28f682 passed 51 of 52 (three of them expected failures), and the one failure (supervisor click in Outpost-04) is fixed in 6f122bf. The e2e jobs on GitHub are still red; AGENT_HANDOFF.md puts this down to slow loading there
- [x] 3.3 Owner signs off the look (approved 2026-12-22 00:03 from the 11 before/after pairs, relayed by the coordinating session)
