# How Collex should feel

On 31 December 2026 the owner described the movement and combat as snappy and the first fights as fun. Treat that build as the reference for timing. The sound, the world beyond the Zone 0 corridor, the inventory mannequin and the travel screen earned specific praise. Preserve those choices when fixing friction.

## From the title to the first step

Give the player one clear signal of what is happening. Before the title the orbital loader shows startup progress. After character selection and between floors the travel circle stays on screen through scene assembly, asset upload, shader preparation, first draws and settling. Let it visibly finish. A few more seconds under cover are preferable to a pause during the camera move or first fight. Zone 0 turns twice. Other zones fade in with a quarter turn. The hub opens through a widening circle and descends from about 69 degrees over two seconds with a 45-degree turn. Class selection stays visible beside the other character choices. The first player turn should feel as smooth as the tenth.

Judge this on a cold browser profile as well as a saved character. Walk the first corridor, turn past the walls, swing at the first pack and cross the first gate. Inspect the longest frame around each action separately. An average over a minute can conceal every one of these interruptions. See [the loading measurements](engineering/early-loading-2026-12-31.md).

## Hands, movement and combat

- The target is visible response within two frames. The simulation advances at 60 steps per second. Interpolate the picture between steps. Keep short taps through a frame that advances no simulation, including hit stop.
- Dragging a held pointer back to the feet should settle the character. Allow a little movement of the pointer before walking again. A wall should allow sliding without pulling the character back to a tile centre. A boot touching the low edge should never trigger a cyan flash.
- WASD takes over immediately from a click destination. Left-click on ground walks, on a hostile closes to weapon reach and attacks. Holding right-click cancels the walk and attacks in place toward the pointer. Releasing it must leave no old destination waiting. Space dodges. A click on a dock button must never steal the next Space.
- Keep the feet planted through a turn, let the body follow the weapon, and preserve the readable moment of contact. The camera should follow without dragging the aim. The feel targets are 80–200 ms of camera smoothing and 150–250 ms animation blends. Test quick reversals and short clicks as well as long runs.
- The player should see the edge of a dangerous attack and the floor beneath it. Keep the rim legible and the fill translucent. Walls between camera and player may lower. When the view is clear, walls beside and behind the player should hold their shape. Check the corner beside the pressure gauge in Corroded Noir from both directions. Watch moving shadows when panning slowly on Ultra.
- Let the existing impact sounds, hit reactions and streak display carry the fight. Never narrate streak decay in floating text. A single gear label belongs beside the item. Large piles need separate clickable targets.
- Q gives a 45% dose over a second and clears poison. Its button shows seconds until the next dose. Allow 15 seconds of play between successful injections. A refused attempt leaves the injector ready. Base recovery adds 1% of maximum health every five seconds of play, subject to healing modifiers and the health cap.

## One decision at a time

A new arrival needs a person, a destination and one explanation. Keep advanced build choices out of the first visit. A talk cue should follow the speaker even when they walk away from their desk. F or a click should reach the same service. Choosing the first Zone should leave a postponed conversation with its speaker. In the bag, dragging the mannequin should turn it consistently in both directions. Check the first short drag and reversal.

The three floors of Corroded Noir form a learnable route. Each has a distinct plan, repeated on new runs. Hubs and the final arena stay fixed. Other campaign zones retain the same floor plans during an unfinished run and can change on a new run. At the last kill, look for the open gate and use F or click. After death, Retry Floor is the primary choice. Return to Outpost is available separately. In a campaign zone T and Return take the player home. In hubs T opens the stash when available. A custom action binding takes priority.

The exit keeps its illuminated floor ring in every sector. The surrounding supports change shape, with low arms in the Wet Room to leave the centre clear. At the Triptych gate each hollow diamond fills when its corresponding monolith aligns. Only the open gate lets the player through.

## A reload should cost little

A browser session can end at any moment. Preserve frequent saves without interrupting combat. The [save controller](../src/game/game/saving.ts) normally requests a write after 12 seconds of play. During combat it checks again every quarter second for up to 18 more seconds. Floor transitions, successful purchases, repairs and deaths trigger saves independently. Hiding the tab requests a save and pauses normal play. Page exit makes another best-effort attempt. A browser can terminate a write in progress. Two consecutive failures surface a warning, and a conflicting tab must not overwrite the active character.

A saved run can offer the same floor again. Expect its entrance and the same layout, with earned progress and opened containers remembered. The exact position, enemies in mid-attack and loose drops are transient. Zone 0 restarts at the corridor entrance. A death is charged once when it happens. Reloading on the death screen cannot undo that cost or act as a free retry. An explicit retry starts a fresh attempt in the zone.

For a regression check, buy gear, open a container, inject a stim, reach floor two and reload. Check the character, cooldown, floor and container before continuing. Repeat after hiding the tab, with another tab open, and just after death. Keep [save round trips](../tests/unit/sim/zoneRuns.test.ts) separate from live browser checks. A successful serialization alone cannot establish that the last write reached storage.

### Returning to a sector

From a hub, press N to open the World Atlas or press M and choose Atlas. Select any other unlocked hub to travel directly. From a zone, T returns to the current hub first.

Reuse decoded assets from visited zones while the tier budget has room. At 80% utilization, release older zone assets first. The current hub takes priority until a sector change. Scenery workers have no interaction, hit response, collision or sound cue. A visitor can appear on the first floor away from a boss.

Chest armour can spend a normal affix on 10–20% more stim healing. A maximum roll raises one dose from 45% to 54% of maximum health, including Auto-Stim. The 15-second cooldown and 1% recovery every five seconds stay fixed.

### Crowd movement and drops

The camera, player and enemy roots continue to move every rendered frame. With 18 enemies visible, or with 10 and sustained slow frames, distant free-running poses can update every other frame. Preserve the cadence of driven attacks, bosses and urgent hits. Hold the adjustment for 0.6 seconds as a pack clears. Test in REVIEW → streak-dark on Ultra and check both the approach and the last few enemies.

REVIEW → drop-room has weapon and armour controls for every tier. The first five ranks have distinct sounds per category. Both Artifacts use the same long impact. Durations rise from 180 to 285, 430, 635, 950 and 1580 ms. A low roar enters at Rare, a sweep at Epic, a bell at Legendary and a blast at Artifact. A simultaneous Legendary or Artifact takes precedence over smaller drops. Ground rings are wider. Epic and better appear on the radar, Legendary and Artifact on the full map, subject to exploration. Affliction names only appear while active, with a 280 ms onset and a 160 ms fade. Reduced motion skips both.

Sector I elites have an Uncommon floor and Sector II elites a Rare floor. Zone bosses guarantee Epic in Sector I and Legendary thereafter. From level 25 even a regular kill can yield an Artifact. Only the first story victory over the Sovereign adds an Artifact and a Legendary to ordinary boss loot. Replays bypass refusal and award normal boss loot. Equipment stays at encounter level. A complete run includes the Sovereign payout. Track items per 40-slot bag separately from currency and compare repeated full clears before adjusting volume.

The finale opens on the chair from 30 m out, then takes three seconds to turn 45 degrees and return to the character. The opening camera and the shader warm-up share a pose. Reduced motion skips the move.

In Subdeck Media, the lit wall slits carry moving tape meters. Cyanotype Vault has a slow exposure line on registration marks. On higher detail settings, some service clamps carry a twin-spool tape transport or a contact printer. Neighbouring screens sample different regions of the film or survey. Hub 2 has seven colour-coded feeds from the brass distributor to the stations. The sockets and strips sit flush with the walking surface. Faults remain on the exposed lead. Broken return pipes release steam at their mouths. Water drips in Subdeck, Cyanotype, Amber Dew and Frost Monolith. On higher detail settings, the roofs beyond the walkable route contain furnace shafts in Sodium Lightbox and Ferrofluid Forge, and green sumps in Splintered Web and Synaptic Cortex. They have no collision or combat effect.

### Debug autoplay and arrival

Tap 0 three times to reveal Debug. Open or hide it with 0 or F9. Press 9 to start or stop autoplay during play. It plays on the current save and makes dialogue choices. In a hub it takes the first open uncleared map, stopping only for required clearance. At a floor exit it walks to the gate, pauses for 0.4 seconds and interacts. A blocked threshold still works within manual range.

Autoplay saves a dash for danger, collects nearby gear and fills empty slots. A replacement must improve estimated sustained weapon damage times effective health by more than 5%. The selected weapon class stays the same. The bot becomes selective with bag space and never sells, stores or scraps gear. A full bag stops pickups.

The startup countdown shares the title frame and runs from 004 to 001 as the first modules arrive. The preloader then shows progress. Travel uses the radial display alone. During play the small currency strip sits below the minimap. Routine pack, camera and streak calls share a seeded pause of 24 to 48 seconds. Story, exit and death cues retain their own rules.
