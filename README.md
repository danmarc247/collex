# Collex

A rain-soaked, top-down sci-fi action RPG for the browser, on Three.js r187 (WebGPU with a WebGL 2 fallback). Single player, local, no server. Built with coding agents.

- `GAME.md`: the binding game brief and quality bar (owner).
- `docs/design-bible.md`: the owner's full design and production bible.
- `AGENTS.md`: the rules every agent session loads. `.agents/skills/` holds the detail.
- `openspec/`: what the game should do. `.beads/`: the work queue (`npx bd ready`).

## Run

```bash
bash scripts/setup.sh
```

```bash
npm run dev
```

```bash
npm run verify
```

State on 18 Dec 2026: scaffold only. One lit cube, the fixed-step loop, the test hooks and the verification loop. No game features yet.

Built from the threejs-agent-kit template; `docs/agent-kit.md` records what the kit tested.
