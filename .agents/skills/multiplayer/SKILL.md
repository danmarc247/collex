---
name: multiplayer
description: Use only when GAME.md enables multiplayer - covers the Colyseus server, rooms, state sync, the client connection, HTTP routes and optional PostgreSQL persistence.
---

# Multiplayer and backend

Skip this skill unless `GAME.md` says multiplayer: yes. Server code lives in `server/` with its own `package.json`.

Packages: `colyseus@0.18.12`, `@colyseus/schema@5.0.53`, `express@5.3.0` on the server (Colyseus needs `express` installed), `@colyseus/sdk@0.18.10` on the client. Tested as a round trip in Node: join, message, state sync, HTTP route.

## Server

```ts
import { defineServer, defineRoom, createRouter, createEndpoint, Room } from 'colyseus';
import { Schema, MapSchema, type } from '@colyseus/schema';

class Player extends Schema {}
type('number')(Player.prototype, 'x');
class State extends Schema { constructor() { super(); this.players = new MapSchema(); this.tick = 0; } }
type({ map: Player })(State.prototype, 'players');
type('number')(State.prototype, 'tick');

class GameRoom extends Room {
  onCreate() {
    this.state = new State(); this.maxClients = 4;
    this.onMessage('move', (client, dx) => { this.state.players.get(client.sessionId).x += dx; });
    this.setSimulationInterval(() => { this.state.tick++; /* step(world, actions, 1/60) */ }, 1000 / 60);
  }
  onJoin(client) { const p = new Player(); p.x = 0; this.state.players.set(client.sessionId, p); }
  onLeave(client) { this.state.players.delete(client.sessionId); }
}

const server = defineServer({
  rooms: { game: defineRoom(GameRoom) },
  routes: createRouter({ health: createEndpoint('/health', { method: 'GET' }, async () => ({ ok: true })) }),
});
await server.listen(2567);
```

Define schema fields with the `type(...)(Class.prototype, 'field')` form shown here (tested) or the package's `schema()` helper. Do not rely on decorators. In TypeScript, declare the fields on the class as well (`declare players: MapSchema<Player>; declare tick: number;`).

## Client

```ts
import { Client } from '@colyseus/sdk';
const room = await new Client('http://localhost:2567').joinOrCreate('game');
room.send('move', 3);
room.state.players.get(room.sessionId);       // synced state
```

Load the SDK with dynamic `import()` so single-player sessions do not download it.

## Rules

- The server is authoritative. It runs the same `src/sim` `step()` and the same Rapier build as the client. Clients send actions, never positions or outcomes.
- Clients may predict their own movement and correct toward server state; they never decide hits, pickups or scores.
- Validate every message and every HTTP body with `zod` before use. Ignore and count invalid ones.
- HTTP endpoints (health, saves, leaderboards) use the built-in router shown above; no second web framework.
- Room state holds only what all clients need. Per-player secrets stay out of shared state.
- Physics results can differ between machines, which is one more reason the server decides.

## Persistence (only if needed)

PostgreSQL through `drizzle-orm@0.45.4` and `pg@8.23.1`: `import { drizzle } from 'drizzle-orm/node-postgres'`, tables with `pgTable` from `drizzle-orm/pg-core`. Imports were checked; no database was run in testing. Connection string comes from an environment variable, never from the repository.

## Tests

Use `@colyseus/testing@0.18.6`: `boot(defineServer(...))`, `createRoom`, `connectTo` for each client, then assert on `room.state` and on each client's `state`. A run with eight clients sending 200 messages lost none. The pattern and load testing with `@colyseus/loadtest` are in the `test-strategy` skill.
