import type { TilesetId } from '../view/level/tilesets';
import { bossReviews } from './reviewsBosses';
import { outpost } from './reviewsCombat';

/** The entrance of every boss, one jump each. Part of `reviews`. */
const jump = <Id extends string, Look extends TilesetId>(id: Id, look: Look, level: number, name: string) =>
  ({
    ...outpost,
    id: `entrance-${id}`,
    issue: 'boss-entrance',
    level,
    look,
    check: `You cannot die. Walk up the screen towards ${name}. As soon as you see each other, play halts, the interface goes, the camera moves in, the boss poses with a sound of its own under its name, and play goes on where it stopped. Judge pose, name and sound together, then load the jump again and skip it with an attack.`,
  }) as const;

export const entranceReviews = [
  jump('auditor', 'corroded_noir', 5, 'the Rorschach Auditor'),
  jump('deck', 'subdeck_media', 7, 'the Deck-05 Sovereign'),
  jump('architect', 'cyanotype_vault', 9, 'the Prussian Architect'),
  jump('arbiter', 'sodium_lightbox', 11, 'the Monolith Arbiter'),
  jump('copper', 'ferrofluid_forge', 13, 'the Copper-Oxide Prime'),
  jump('amber', 'amber_dew', 14, 'the Amber Manifold'),
  jump('cobalt', 'amber_dew', 15, 'the Cobalt Leviathan'),
  jump('regulator', 'bloom_gallery', 17, 'the Ultraviolet Regulator'),
  jump('warden', 'triptych_monolith', 18, 'the Three-Panel Warden'),
  jump('ruby', 'polarized_prism', 19, 'the Ruby Chevron Prime'),
  jump('coral', 'white_void', 21, 'the Alabaster Coral'),
  jump('compass', 'schematic_vellum', 22, 'the Compass Vector'),
  jump('gold', 'frost_monolith', 23, 'the Gold-Veined Monolith'),
  jump('weaver', 'splintered_web', 25, 'the Splintered Weaver'),
  jump('parallax', 'astrolabe_abyss', 26, 'the Celestial Parallax'),
  jump('cortex', 'synaptic_cortex', 28, 'the Cortex Node Zero'),
  jump('pale', 'wet_room_finale', 30, 'the Pale Sovereign'),
] as const;

/** The other moment in which the camera leaves the player: the first look at a Zone. */
const arrival = {
  ...outpost,
  id: 'arrival',
  issue: '#13',
  zone: 'zone0_prologue',
  check: 'Watch one orbit in three seconds and check when the HUD returns.',
} as const;

/** Their bodies and their entrances. */
export const allBossReviews = [...bossReviews, ...entranceReviews, arrival] as const;
