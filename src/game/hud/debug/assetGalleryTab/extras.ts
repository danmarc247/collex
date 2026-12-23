import type { EnemyRole } from '../../../view/actors/enemyModels';
export const EXTRA_CHARACTERS: readonly {
  filename: string;
  role: string;
  heightLabel: string;
  note: string;
}[] = [
  {
    filename: 'hero_k04_couture.glb',
    role: 'HERO RIG',
    heightLabel: '1.73m',
    note: 'Couture-sci-fi Unit K-04 hero GLB (ceramic visor, carapace coat, alloy pauldron)',
  },
  {
    filename: 'op_optics_tech.glb',
    role: 'OPERATOR',
    heightLabel: 'STATION',
    note: 'Outpost Optics Lab Technician (gaffer station operator)',
  },
  {
    filename: 'op_quartermaster.glb',
    role: 'OPERATOR',
    heightLabel: 'STATION',
    note: 'Outpost Quartermaster-09 (merchant station operator)',
  },
  {
    filename: 'op_telemetry_archivist.glb',
    role: 'OPERATOR',
    heightLabel: 'STATION',
    note: 'Outpost Telemetry Archivist (supervisor station operator)',
  },
];

export const EXTRA_ENEMIES: readonly { id: string; filename: string; role: EnemyRole; note: string }[] = [
  {
    id: 'grit_b2_boiler_drone',
    filename: 'grit_b2_boiler_drone.glb',
    role: 'drone',
    note: 'Riveted cast-iron pressure-vessel drone',
  },
  {
    id: 'grit_b2_cinder_sentinel',
    filename: 'grit_b2_cinder_sentinel.glb',
    role: 'standin',
    note: 'Concrete-and-rebar hooded sensor stalker',
  },
  {
    id: 'grit_b2_iron_leech',
    filename: 'grit_b2_iron_leech.glb',
    role: 'runner',
    note: 'Segmented corroded-steel crawler with hydraulic pincers',
  },
  {
    id: 'grit_b2_welder_husk',
    filename: 'grit_b2_welder_husk.glb',
    role: 'standin',
    note: 'Arc-welder automaton with gas tank backpack',
  },
  {
    id: 'grit_b3_ash_stalker',
    filename: 'grit_b3_ash_stalker.glb',
    role: 'runner',
    note: 'Soot-cloaked stalker with fractured faceplate & rebar spike',
  },
  {
    id: 'grit_b3_furnace_warden',
    filename: 'grit_b3_furnace_warden.glb',
    role: 'enforcer',
    note: 'Oxidized boiler-plate bruiser with chest furnace',
  },
  {
    id: 'grit_b3_rivet_hound',
    filename: 'grit_b3_rivet_hound.glb',
    role: 'runner',
    note: 'Low-slung quadrupedal scrap-iron hunter',
  },
  {
    id: 'grit_b3_wire_swarm',
    filename: 'grit_b3_wire_swarm.glb',
    role: 'drone',
    note: 'Rusted wire-frame strut & optical node swarm',
  },
  {
    id: 'grit_conduit_stalker',
    filename: 'grit_conduit_stalker.glb',
    role: 'runner',
    note: 'Wire-and-rebar stalker with exposed conduit spine',
  },
  {
    id: 'grit_rebar_juggernaut',
    filename: 'grit_rebar_juggernaut.glb',
    role: 'enforcer',
    note: 'Concrete-and-steel slab bruiser with rebar cage',
  },
  {
    id: 'grit_slag_crawler',
    filename: 'grit_slag_crawler.glb',
    role: 'runner',
    note: 'Low-slung corroded iron swarm crawler',
  },
  {
    id: 'grit_static_wraith',
    filename: 'grit_static_wraith.glb',
    role: 'heretic',
    note: 'Fractured monochrome wire-frame & tarp phantom',
  },
];

export const EXTRA_WEAPONS: readonly {
  filename: string;
  weaponClass: string;
  label: string;
  note: string;
}[] = [
  {
    filename: 'grit_conduit_maul.glb',
    weaponClass: 'proptool',
    label: 'Conduit Maul',
    note: 'Heavy weighted steel conduit breaker/hammer',
  },
  {
    filename: 'grit_rebar_driver.glb',
    weaponClass: 'rifle',
    label: 'Rebar Driver',
    note: 'Heavy pneumatic rebar nail-driver rifle',
  },
  {
    filename: 'grit_rivet_scattergun.glb',
    weaponClass: 'shotgun',
    label: 'Rivet Scattergun',
    note: 'Twin-chamber industrial rivet scattergun',
  },
  {
    filename: 'grit_slag_cutter.glb',
    weaponClass: 'baton',
    label: 'Slag Cutter',
    note: 'Brutalist arc-slag cutter',
  },
];

export const EXTRA_LANDMARKS: readonly string[] = [
  'biome_finale_water_curb.glb',
  'biome_hub_terminal_bank.glb',
  'biome_violet_truss.glb',
  'grit_arch_bulkhead_door.glb',
  'grit_arch_buttress.glb',
  'grit_arch_catwalk_pylon.glb',
  'grit_arch_drain_culvert.glb',
  'grit_concrete_sluice.glb',
  'grit_rebar_obelisk.glb',
  'grit_transformer_bank.glb',
  'grit_ventilation_shaft.glb',
];

export const EXTRA_PROPS: readonly string[] = [
  'grit_drop_coat_bundle.glb',
  'grit_drop_helmet_shell.glb',
  'grit_drop_pauldron_plate.glb',
  'grit_drop_relay_core.glb',
  'grit_noir_grate_hatch.glb',
  'grit_pickup_alloy_ingot.glb',
  'grit_pickup_cipher_module.glb',
  'grit_pickup_scrip_case.glb',
  'grit_pickup_stim_injector.glb',
  'grit_station_salvage_press.glb',
  'grit_station_supply_locker.glb',
  'grit_station_telemetry_rack.glb',
  'grit_station_workbench.glb',
  'ph_b4_crowbar_01.glb',
  'ph_b8_metal_jerrycan_green.glb',
  'ph_b8_plastic_crate_03.glb',
  'ph_b8_plastic_jerrycan.glb',
  'ph_b8_steel_frame_shelves_03.glb',
  'ph_b8_street_lamp_02.glb',
  'ph_fire_alarm.glb',
  'ph_korean_fire_extinguisher_01.glb',
  'ph_plastic_container.glb',
  'ph_security_camera_02.glb',
  'scifi_cable_spool.glb',
  'scifi_conduit_pipe_bundle.glb',
  'scifi_cryo_canister.glb',
  'scifi_floor_monitor.glb',
  'scifi_holo_beacon.glb',
  'scifi_patch_cable_rack.glb',
  'scifi_vent_grate_box.glb',
  'scifi_warning_bollard.glb',
];
