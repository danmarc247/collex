# Design

## Where the pieces come from
The pieces are cut from the model that stands in the Zone when the Zone loads, not stored in a file.

- The models are assemblies: 20 to 100 closed parts that touch. Those are the real seams, so no plane has to be guessed and no fracture is needed (nothing breakable is stone).
- Colour is decided per Zone from the whole object (`harmony/finishes.ts`). Pieces cut from the finished object have its colours by construction; a stored file would need its own colouring and would drift.
- Models are still being replaced. A new model gets its pieces without another export, and the download grows by nothing.

Steps, in `props/breakup/`: find the parts; open the hull (a box into bent sheets, a drum into a can that rolls, staves and a lid); let every other part join the nearest piece; simplify parts that are too dense; add chips. Every piece has a triangle limit.

## Flight: a small solver on the processor
| | Closed paths in the vertex shader | Fixed-step solver on the processor |
|---|---|---|
| Walls, other furniture | must be solved ahead of time anyway | natural |
| Rest flat on a face | needs the end pose in advance | natural |
| Cost | none per frame | measured in verification.md |
| Material | needs its own vertex code, so its own program | the shared material as it is |

The solver wins: at most 150 boxes fly at once. Each is a box or a drum with eight or ten contact points, real gravity, impulses with friction at the contact points, and hexagonal walls. Steps are 1/120 s and the variation is a hash of level seed, prop and piece, so the same blow gives the same flight. A physics engine is not needed: pieces do not touch each other.

A piece that is nearly still tips over onto its nearest stable face and sleeps. A sleeping piece costs nothing. A piece that cannot be freed from a wall dissolves.

## Drawing
One mesh with the material of the furniture kit, its buffers at full size and its program compiled with the Zone. The buffers are divided into blocks of 24 triangles: a piece takes 2 to 6, the processor turns its corners, and only blocks that changed are uploaded. A `BatchedMesh` was built first and dropped: WebGPU draws every distinct shape of a batch on its own, which took the review hall from 86 to 297 draw calls. Now it is one draw in the picture and one in the shadow. Dissolving uses the screen-door pattern the props already use.

At most 150 pieces fly and 250 rest (low and minimal: 60 and 100). When a place is needed, the oldest resting piece dissolves.

## The blow
`propBreak` has a place and no direction. The view keeps the last swing, shot, dodge and explosion and takes the one that reaches the object; an explosion in the same picture comes first. Without one, pieces fly away from the player. The event stays as it is, so the simulation does not change.

## Readability
Pieces darken after they come to rest, nothing on them glows, and larger ones under an attack warning dissolve.
