/** The parts the short lines are made of. */
/**
 * Grounded hard sci-fi proximity bark grammar for `kband == 0`.
 * Strictly contains zero film-set, theatrical, or meta terminology.
 */
export const GROUNDED_BARK_GRAMMAR: Record<string, string[]> = {
  pellOrigin: [
    'Requisition manifest #batchId#: #pellItem# logged at #pellTolerance#. Keep your dry seals fastened.',
    'Supply locker #batchId# verified. #pellItem# awaiting Unit K-04 draw before transit.',
    'Boiler manifold holding steady. #pellItem# packed in oilcloth for sub-deck sweep.',
  ],
  solisOrigin: [
    'Collimator bench #batchId# locked at 400 nanometers. #solisCheck# before entering runoff fog.',
    'Optics bay active, Unit K-04. #solisCheck#; condensate collects along the quartz prism every hour.',
    'Visor calibration nominal on bench #batchId#. #solisCheck# and keep gloves off the emitter glass.',
  ],
  krollOrigin: [
    'Telemetry bus #batchId# active. #krollNote#; maintain helmet transponder lock past the bulkhead.',
    'Archive console #batchId# logging clean downlink packets. #krollNote# before unlatching Gate Four.',
    'Sub-deck relay #batchId# shows twelve percent moisture drag. #krollNote# on approach.',
  ],
  sump_sweeperOrigin: [
    'Drain grate #batchId# running heavy with ferric condensate. #crewNote# near the wet channel.',
    'Sump pump #batchId# cycled twice this hour. #crewNote# along the lower deck seam.',
  ],
  offshift_runnerOrigin: [
    'Off-shift bench #batchId# is dry enough to catch breath. #crewNote# while the air scrubbers cycle.',
    'Just cleared sub-deck sweep #batchId#. #crewNote#; boiler pressure drops near the east sluice.',
  ],
  crate_courierOrigin: [
    'Hauling sealed ballast #batchId# to the relay bay. #crewNote# near the loading strip.',
    'Manifest #batchId# clears three carbide canisters for Gate Four. #crewNote# in the corridor.',
  ],
  batchId: ['NX-04', 'K4-19', 'RX-72', 'SL-08', 'V3-44', 'T9-11'],
  pellItem: [
    'Sintered carbide shims',
    'Sodium-cooled capacitors',
    'Titanium ballast plates',
    'Hydraulic collar gaskets',
  ],
  pellTolerance: ['84 percent tolerance', 'nominal pressure', 'zero moisture bleed', 'spec clearance'],
  solisCheck: [
    'Hold steady for dielectric prism sweep',
    'Check your pauldron ceramic seam',
    'Verify infrared reticle alignment',
    'Purge residual vapor from the housing',
  ],
  krollNote: [
    'Barometric differential holds at 38 kPa',
    'Copper intercom trunks remain corroded below deck',
    'Gate hydraulics are pressurized and nominal',
    'Backup radio carrier repeats every sixty ticks',
  ],
  crewNote: [
    'Watch footing on the slick concrete',
    'Sodium floodlamps flicker on the fourteen-second relay',
    'Check boot seals against caustic runoff',
    'Keep clear of the overhead pressure valves',
  ],
};

/**
 * Subtle deadpan slip grammar for `kband >= 1` (`1` = uneasy, `2` = certain).
 */
export const SLIP_BARK_GRAMMAR: Record<string, string[]> = {
  pell_1: [
    'Checking your prop—uh, hardware manifest #batchId#. Three ration crates arrived with identical dent marks.',
    'Marking the floor tally for locker #batchId#... odd, the stencil ink never seems to smudge.',
  ],
  pell_2: [
    'Central never empties these ballast crates, K-04. Overnight they just swap the painted serial lids.',
    'Signed the same requisition sheet four shifts running. The carbon copy fills itself out before I touch it.',
  ],
  solis_1: [
    'Zeroing your hit-zone bounds... sorry, aligning your visor collimator on bench #batchId#.',
    'Adjusting frame luminance tolerance... I mean checking the sodium lamp ballast.',
  ],
  solis_2: [
    'Drilled an anchor bolt into Corridor Wall Nine yesterday and punched straight into hollow lath framing.',
    'The overhead sodium rigging hangs from open rafters above those concrete ceiling panels.',
  ],
  kroll_1: [
    'Flushing your telemetry script—sorry, clearing the downlink relay buffer on bus #batchId#.',
    'Telemetry terminal predicted your sector tally four minutes before you stepped off the lift.',
  ],
  kroll_2: [
    'The lift shaft never travels laterally between sectors. It just rotates the same modular chambers outside the hatch.',
    'Bulkhead latch #batchId# was never mechanically bolted. The timer only trains units to wait for clearance.',
  ],
  sump_sweeper_1: [
    'Sweeping the same chalked puddle marks from last shift... drainage meter says the floor is bone dry.',
    'Three grates in this channel terminate in solid masonry two inches past the grille.',
  ],
  sump_sweeper_2: [
    'Lifted grate #batchId# an hour ago. No sump pipe underneath—just painted plywood bracing.',
    'Water pump hums on a sixty-second loop even with the main power breaker pulled.',
  ],
  offshift_runner_1: [
    'These rest bench bolts stop short of any structural beam. Best not to lean back too hard.',
    'Counted four identical scuff trails down Corridor Seven before anyone walked it this shift.',
  ],
  offshift_runner_2: [
    'Off-shift klaxon runs off a magnetic loop—sorry, an automated shift relay.',
    'Whenever the corridor lights dim, you can hear footsteps pacing behind the hollow north partition.',
  ],
  crate_courier_1: [
    'Hauling the same four sealed cases from Bay 1 to Bay 5. Half of them feel packed with dry foam.',
    'Manifest #batchId# lists this corridor as pressurized exterior scaffolding.',
  ],
  crate_courier_2: [
    'Checked inside crate #batchId# when the latch slipped. Just numbered sandbags for weight.',
    'Bay 7 manifest marks an exterior cargo dock, though there is only painted sheetrock behind the gate.',
  ],
  batchId: ['NX-04', 'K4-19', 'RX-72', 'SL-08', 'V3-44', 'T9-11'],
};
