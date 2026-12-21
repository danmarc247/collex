# Design: Autonomous Playthrough Bot & Debug Auto-Play Mode

- **Pure Sim Separation:** `src/sim/ai/autoplayBot.ts` lives under `src/sim/` (zero `three` or DOM imports), taking `(sim, botState)` and returning a standard `Actions` frame.
- **Navigation & Backtracking:** Uses BFS/A* over walkable hex cells to pick nearest unexplored frontier or active enemy/drop/exit; detects stall (`< 0.3 m` progress over `90` ticks) and pops/blacklists stuck waypoints to backtrack cleanly.
- **Live Debug Hook:** When `AUTO-PLAY` is enabled in Debug (`[TAB]`), `game.ts` feeds `stepAutoplayBot(sim)` into the input action stream instead of keyboard/mouse, while keeping `Escape` or toggling off immediately responsive.
