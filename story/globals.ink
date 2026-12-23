// ============================================================================
// COLLEX // globals.ink
// Shared state and the pure helper functions of the story. Nothing in this
// file prints text. The game (src/game/story) writes the "mirror" variables
// before it visits a knot; the story owns everything else.
// ============================================================================

// ---------------------------------------------------------------------------
// Chapters. Numbers are TOLD order (the order of the file). The true order of
// events is story_index(n) below. Chapter 17 is the alternative ending.
// ---------------------------------------------------------------------------
LIST chapters = ch01, ch02, ch03, ch04, ch05, ch06, ch07, ch08, ch09, ch10, ch11, ch12, ch13, ch14, ch15, ch16, ch17
VAR seen = ()

// ---------------------------------------------------------------------------
// Mirrors: written by the game before every visit. Read only by the story.
// ---------------------------------------------------------------------------
VAR scene = "hub"        // hub | tenement | foundry | stacks | reference
VAR station = ""         // merchant | gaffer | supervisor | vending | proptable | dubbing | gate | exit | ""
VAR zone = ""            // zone id, e.g. wet_room_finale; "" where the level has none
VAR depth = 0            // current Stacks floor or zero-based outpost index
VAR best_depth = 0       // deepest Stacks floor ever reached
VAR sectors = 0          // sectors cleared
VAR deaths = 0
VAR kills = 0
VAR compliance = 0       // 0..100
VAR friction = 0         // 0..100
VAR tick = 0             // simulation step counter

// Per-bark inputs, also written by the game.
VAR pick = 0             // 0..99, a roll from the story director's seeded Rng
VAR tier = 0             // item tier for tier and vending barks
VAR streak = 0           // kills inside the streak window
VAR still_secs = 0       // seconds without input

// ---------------------------------------------------------------------------
// Story-owned state.
// ---------------------------------------------------------------------------
VAR knowledge = 0        // earned by chapters and choices, 0..100 (passive part added by know())
VAR trust_merchant = 3   // 0..10
VAR trust_gaffer = 2
VAR trust_supervisor = 2
VAR trust_dubbing = 2
VAR trust_proptable = 2
VAR trust_solis = 0
VAR trust_kroll = 0
VAR trades_merchant = 0
VAR trades_gaffer = 0
VAR trades_supervisor = 0
VAR trades_dubbing = 0
VAR trades_proptable = 0
VAR vend_bricks = 0

// Choice and realization flags across the 5 Sectors.
VAR kept_receipt = false
VAR refused_to_fall = false
VAR heard_laugh = false
VAR has_pen = false
VAR burned_pages = false
VAR signed_renewal = false
VAR has_umbrella = false
VAR heard_standing_order = false
VAR k03_hash_matched = false
VAR ending = ""          // "" | quiet | courtesy | audit | renewal

// ---------------------------------------------------------------------------
// Arithmetic helpers.
// ---------------------------------------------------------------------------
=== function clamp(x, lo, hi)
{ x < lo:
    ~ return lo
}
{ x > hi:
    ~ return hi
}
~ return x

// Changes a trust (or any 0..10) variable by n, kept inside 0..10.
=== function bump(ref v, n)
~ v = clamp(v + n, 0, 10)
~ return v

// Earns knowledge, kept inside 0..100.
=== function learn(n)
~ knowledge = clamp(knowledge + n, 0, 100)
~ return knowledge

// The part of "what K-04 knows" that the world teaches by itself.
=== function passive()
~ return MIN(25, deaths * 2 + friction / 4 + best_depth)

=== function know()
~ return MIN(100, knowledge + passive())

// 0 cold (0..2), 1 neutral (3..5), 2 warm (6..8), 3 confidant (9..10).
=== function band(t)
{ t <= 2:
    ~ return 0
}
{ t <= 5:
    ~ return 1
}
{ t <= 8:
    ~ return 2
}
~ return 3

// 0 unaware (below 25), 1 uneasy (25..54), 2 certain (55 and above).
=== function kband()
{ know() < 25:
    ~ return 0
}
{ know() < 55:
    ~ return 1
}
~ return 2

=== function total_trust()
~ return trust_merchant + trust_gaffer + trust_supervisor + trust_dubbing + trust_proptable + trust_solis + trust_kroll

// Which narrative phase the story is in. Phase 4 starts when chapter 15 has been told.
=== function act()
{ seen ? ch15:
    ~ return 4
}
{ know() >= 55 || (seen ? ch10):
    ~ return 3
}
{ know() >= 25 || sectors >= 3:
    ~ return 2
}
~ return 1

=== function in_sector()
~ return scene == "tenement" || scene == "foundry" || scene == "stacks" || zone_sector() >= 3

// Sector of the current zone: 3, 4 or 5 in the zones of Sectors III to V, 0 anywhere else.
// The last map (wet_room_finale) is not one of them, so nothing delays the finale there.
=== function zone_sector()
{ zone:
- "bloom_gallery": ~ return 3
- "triptych_monolith": ~ return 3
- "polarized_prism": ~ return 3
- "white_void": ~ return 4
- "schematic_vellum": ~ return 4
- "frost_monolith": ~ return 4
- "splintered_web": ~ return 5
- "astrolabe_abyss": ~ return 5
- "synaptic_cortex": ~ return 5
}
~ return 0

=== function chapter_seen(n)
~ return seen ? chapters(n)

=== function at(s)
~ return station == s

// ---------------------------------------------------------------------------
// Commerce raises trust slowly: every fourth trade with a vendor is +1, up to 6.
// Chapter choices can go higher or lower.
// ---------------------------------------------------------------------------
=== function note_trade(who)
{ who == "merchant":
    ~ trades_merchant += 1
    { trades_merchant % 4 == 0 && trust_merchant < 6:
        ~ trust_merchant += 1
    }
}
{ who == "gaffer":
    ~ trades_gaffer += 1
    { trades_gaffer % 4 == 0 && trust_gaffer < 6:
        ~ trust_gaffer += 1
    }
}
{ who == "supervisor":
    ~ trades_supervisor += 1
    { trades_supervisor % 4 == 0 && trust_supervisor < 6:
        ~ trust_supervisor += 1
    }
}
{ who == "dubbing":
    ~ trades_dubbing += 1
    { trades_dubbing % 4 == 0 && trust_dubbing < 6:
        ~ trust_dubbing += 1
    }
}
{ who == "proptable":
    ~ trades_proptable += 1
    { trades_proptable % 4 == 0 && trust_proptable < 6:
        ~ trust_proptable += 1
    }
}
~ return 0

// ---------------------------------------------------------------------------
// The true order of events. told n -> story n. A permutation of 1..17.
// ---------------------------------------------------------------------------
=== function story_index(n)
{ n:
- 1: ~ return 5
- 2: ~ return 7
- 3: ~ return 8
- 4: ~ return 3
- 5: ~ return 1
- 6: ~ return 2
- 7: ~ return 9
- 8: ~ return 10
- 9: ~ return 4
- 10: ~ return 12
- 11: ~ return 6
- 12: ~ return 11
- 13: ~ return 13
- 14: ~ return 14
- 15: ~ return 15
- 16: ~ return 16
- 17: ~ return 17
}
~ return 0

// Which act a chapter belongs to.
=== function chapter_act(n)
{ n <= 4:
    ~ return 1
}
{ n <= 8:
    ~ return 2
}
{ n <= 14:
    ~ return 3
}
~ return 4

// ---------------------------------------------------------------------------
// Unlock rules. The single source of truth for "is chapter n due now".
// know() already includes the passive part. Chapter 17 is never due on its
// own: it is reached from the end of chapter 16.
// ---------------------------------------------------------------------------
=== function chapter_ready(n)
{ early_ward() && n >= 8 && n <= 12 && zone != "wet_room_finale":
    ~ return false
}
{ seen ? chapters(n):
    ~ return false
}
// The final map belongs to chapter 16. The gate of Outpost V has already asked for knowledge 90.
{ zone == "wet_room_finale" && n != 16:
    ~ return false
}
{ n:
- 1: ~ return in_sector()
- 2: ~ return at("merchant") && (sectors >= 1 || deaths >= 1)
- 3: ~ return scene == "foundry" || (in_sector() && kills >= 40)
- 4: ~ return in_sector() && sectors >= 2 && (seen ? ch01)
- 5: ~ return (zone_sector() >= 3 || (scene == "stacks" && best_depth >= 2)) && know() >= 20
- 6: ~ return at("supervisor") && (trust_supervisor >= 4 || know() >= 25)
- 7: ~ return at("gaffer") && (deaths >= 2 || friction >= 20)
- 8: ~ return (zone_sector() >= 3 || scene == "foundry" || scene == "stacks") && sectors >= 3 && know() >= 30
- 9: ~ return (zone_sector() >= 4 || (scene == "stacks" && best_depth >= 5)) && know() >= 35
- 10: ~ return in_sector() && compliance >= 55 && kills >= 150
- 11: ~ return at("proptable") && know() >= 40
- 12: ~ return at("dubbing") && (know() >= 45 || trust_dubbing >= 5)
- 13: ~ return (zone_sector() >= 5 || (scene == "stacks" && best_depth >= 7)) && know() >= 55
- 14: ~ return scene == "hub" && (depth == 3 || depth == 4) && at("supervisor") && (seen ? ch06) && know() >= 65
- 15: ~ return scene == "hub" && depth == 4 && at("gate") && hub5_ludo_all_zones_clear && (seen ? ch14) && know() >= 80
- 16: ~ return zone == "wet_room_finale" && (seen ? ch15)
}
~ return false

// 0..100 for the interface decay: 60 percent chapters told, 40 percent knowledge.
=== function story_progress()
~ return (LIST_COUNT(seen) * 60) / 17 + (know() * 40) / 100

// Number of refusal endings the story offers right now: none while the player has never gone off protocol.
=== function refusal_open()
~ return friction >= 15

// Combat floors use depth for floor number. Only hubs use it for the sector.
=== function early_ward()
~ return zone_sector() == 0 && (scene == "tenement" || scene == "foundry" || (scene == "hub" && depth < 2))

=== function ambient_act()
{ early_ward():
    ~ return 1
}
~ return act()

=== function ambient_band()
{ early_ward():
    ~ return 0
}
~ return kband()
