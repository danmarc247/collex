export const EXTRA_CHARACTERS: readonly {
  filename: string;
  role: string;
  heightLabel: string;
  note: string;
}[] = [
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

export const EXTRA_LANDMARKS: readonly string[] = [
  'biome_finale_water_curb.glb',
  'grit_arch_drain_culvert.glb',
  'grit_concrete_sluice.glb',
  'grit_ventilation_shaft.glb',
];

export const EXTRA_PROPS: readonly string[] = [
  'grit_station_salvage_press.glb',
  'grit_station_supply_locker.glb',
  'grit_station_telemetry_rack.glb',
  'grit_station_workbench.glb',
];
