COLLEX — Owner MP3 Loop Folder
==============================

Drop your own seamless `.mp3` music loops into this folder (`public/music/`).
The built-in Web Audio loop engine (`src/engine/audio/musicPlayer.ts`) automatically
detects, decodes, loops, and smoothly crossfades tracks with zero bundled music:

Priority order when entering a Hub or Zone:
  1. `<tilesetId>.mp3`  (e.g. `projection_sanctuary.mp3`, `white_void.mp3`, `bloom_gallery.mp3`, `sodium_lightbox.mp3`)
  2. `<scene>.mp3`      (e.g. `hub.mp3`, `tenement.mp3`, `foundry.mp3`, `stacks.mp3`)
  3. `default.mp3`

You can also audition any local `.mp3` file live without copying it here by opening
the in-game `[DBG]` (F9) menu -> LIVE STATE -> MP3 LOOP ENGINE.
